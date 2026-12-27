import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import {
  AnnouncementModel,
  type AnnouncementDocument,
} from "@/lib/models/announcement"
import { MemberNotificationModel } from "@/lib/models/member-notification"
import { isAnnouncementVisibleToMember } from "@/lib/announcement-utils"
import { generateNotificationId } from "@/lib/notification-utils"
import { normalizeIcPassport } from "@/lib/auth"
import type { RegistrationMembershipType } from "@/lib/membership-config"

type AnnouncementLike = AnnouncementDocument & { createdAt?: Date }

function announcementNotificationTitle(priority: AnnouncementDocument["priority"]) {
  if (priority === "urgent") return "Urgent announcement"
  if (priority === "important") return "Important announcement"
  return "New announcement"
}

function announcementCreatedAt(announcement: AnnouncementLike) {
  if (announcement.createdAt instanceof Date) return announcement.createdAt
  if (announcement.publishDate) {
    const publishDate = new Date(`${announcement.publishDate}T00:00:00`)
    if (!Number.isNaN(publishDate.getTime())) return publishDate
  }
  return new Date()
}

function notificationPayload(
  announcement: AnnouncementLike,
  icPassport: string
) {
  return {
    notificationId: generateNotificationId(),
    icPassport,
    type: "announcement" as const,
    title: announcementNotificationTitle(announcement.priority),
    message: announcement.title,
    href: `/member/announcements?id=${announcement.announcementId}`,
    referenceId: announcement.announcementId,
    read: false,
    createdAt: announcementCreatedAt(announcement),
    updatedAt: announcementCreatedAt(announcement),
  }
}

export async function notifyMembersOfAnnouncement(announcement: AnnouncementLike) {
  if (announcement.status !== "published") return

  await connectDB()
  await removeAnnouncementNotificationsForUnapprovedApplicants()

  const members = await MembershipApplicationModel.find({
    approvalStatus: "approved",
  }).lean()

  const recipients = members.filter((member) =>
    isAnnouncementVisibleToMember(announcement, member)
  )
  if (recipients.length === 0) return

  const existing = await MemberNotificationModel.find({
    type: "announcement",
    referenceId: announcement.announcementId,
  })
    .select("icPassport")
    .lean()

  const existingIds = new Set(
    existing.flatMap((item) => [item.icPassport, normalizeIcPassport(item.icPassport)])
  )

  const docs = recipients
    .filter(
      (member) =>
        !existingIds.has(member.icPassport) &&
        !existingIds.has(normalizeIcPassport(member.icPassport))
    )
    .map((member) => notificationPayload(announcement, member.icPassport))

  if (docs.length > 0) {
    await MemberNotificationModel.insertMany(docs)
  }
}

export async function removeAnnouncementNotificationsForUnapprovedApplicants() {
  await connectDB()

  const unapproved = await MembershipApplicationModel.find({
    approvalStatus: { $ne: "approved" },
  })
    .select("icPassport")
    .lean()

  const ics = [
    ...new Set(
      unapproved.flatMap((item) => [
        item.icPassport,
        normalizeIcPassport(item.icPassport),
      ])
    ),
  ]

  if (ics.length === 0) return

  await MemberNotificationModel.deleteMany({
    type: "announcement",
    icPassport: { $in: ics },
  })
}

export async function syncAnnouncementNotificationsForMember(member: {
  icPassport: string
  approvalStatus?: string
  membershipType?: RegistrationMembershipType
  approvalDate?: Date | string | null
  applicationDate?: Date | string | null
  accountActive?: boolean
}) {
  await connectDB()
  await removeAnnouncementNotificationsForUnapprovedApplicants()

  if (member.approvalStatus !== "approved") return

  const announcements = await AnnouncementModel.find({ status: "published" }).lean()
  const visible = announcements.filter((announcement) =>
    isAnnouncementVisibleToMember(announcement, member)
  )
  if (visible.length === 0) return

  const ic = normalizeIcPassport(member.icPassport)
  const existing = await MemberNotificationModel.find({
    type: "announcement",
    icPassport: { $in: [member.icPassport, ic] },
  })
    .select("referenceId")
    .lean()

  const existingIds = new Set(
    existing.map((item) => item.referenceId).filter(Boolean)
  )

  const docs = visible
    .filter((announcement) => !existingIds.has(announcement.announcementId))
    .map((announcement) => notificationPayload(announcement, member.icPassport))

  if (docs.length > 0) {
    await MemberNotificationModel.insertMany(docs)
  }
}

export async function deleteAnnouncementNotifications(announcementId: string) {
  await connectDB()
  await MemberNotificationModel.deleteMany({
    type: "announcement",
    referenceId: announcementId,
  })
}
