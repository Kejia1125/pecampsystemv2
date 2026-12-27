import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { EventApplicationModel } from "@/lib/models/event-application"
import {
  AnnouncementModel,
  type AnnouncementDocument,
} from "@/lib/models/announcement"
import { hasFullMemberAccess } from "@/lib/member-access"
import {
  expireElevatedAnnouncementPriorities,
  isElevatedAnnouncementPriority,
  todayDateString,
} from "@/lib/announcement-utils"
import { connectDB } from "@/lib/mongodb"
import { notifyMembersOfAnnouncement } from "@/lib/announcement-notifications"
import {
  isEmailConfigured,
  sendImportantAnnouncementEmail,
  trySendEmail,
} from "@/lib/email"

type SavableAnnouncement = AnnouncementDocument & {
  save: () => Promise<unknown>
}

export async function emailAnnouncementToMembers(
  announcement: SavableAnnouncement
) {
  if (announcement.status !== "published") return
  if (announcement.importantEmailSentAt) return

  const members = await MembershipApplicationModel.find({
    approvalStatus: "approved",
    email: { $exists: true, $ne: "" },
  }).lean()

  let recipients = members

  if (announcement.target === "active") {
    recipients = members.filter((member) => hasFullMemberAccess(member))
  } else if (announcement.target === "pending") {
    recipients = await MembershipApplicationModel.find({
      approvalStatus: "pending",
      email: { $exists: true, $ne: "" },
    }).lean()
  } else if (
    announcement.target === "volunteers" ||
    announcement.target === "speakers"
  ) {
    const type = announcement.target === "volunteers" ? "volunteer" : "speaker"
    const applications = await EventApplicationModel.find({
      type,
      status: "approved",
    })
      .select("applicantIcPassport")
      .lean()
    const ics = new Set(applications.map((item) => item.applicantIcPassport))
    recipients = members.filter((member) => ics.has(member.icPassport))
  }

  const uniqueEmails = new Map<string, string>()
  for (const member of recipients) {
    if (member.email) uniqueEmails.set(member.email.toLowerCase(), member.fullName)
  }

  let delivered = uniqueEmails.size === 0
  for (const [email, fullName] of uniqueEmails) {
    const sent = await trySendEmail(
      () =>
        sendImportantAnnouncementEmail({
          to: email,
          fullName,
          title: announcement.title,
          content: announcement.content,
          priority: announcement.priority,
        }),
      `important announcement to ${email}`
    )
    if (sent) delivered = true
  }

  if (delivered && isEmailConfigured()) {
    announcement.importantEmailSentAt = new Date()
    await announcement.save()
  }
}

export async function publishDueImportantAnnouncements() {
  await connectDB()
  const today = todayDateString()
  const due = await AnnouncementModel.find({
    status: "scheduled",
    publishDate: { $lte: today },
  })

  for (const announcement of due) {
    announcement.status = "published"
    if (isElevatedAnnouncementPriority(announcement.priority)) {
      announcement.priorityUpdatedAt = new Date()
      announcement.pinned = true
    }
    await announcement.save()
    await emailAnnouncementToMembers(announcement)
    await notifyMembersOfAnnouncement(announcement)
  }

  await expireElevatedAnnouncementPriorities()
}

const ANNOUNCEMENT_CHECK_INTERVAL_MS = 60 * 60 * 1000
let announcementTimer: ReturnType<typeof setInterval> | null = null

export function startAnnouncementEmailScheduler() {
  if (announcementTimer) return

  void publishDueImportantAnnouncements().catch((error) => {
    console.error("[Email] Failed to publish due announcements", error)
  })

  announcementTimer = setInterval(() => {
    void publishDueImportantAnnouncements().catch((error) => {
      console.error("[Email] Failed to publish due announcements", error)
    })
  }, ANNOUNCEMENT_CHECK_INTERVAL_MS)
}
