import type { Announcement } from "@/lib/types"
import {
  AnnouncementModel,
  type AnnouncementDocument,
} from "@/lib/models/announcement"
import { hasFullMemberAccess } from "@/lib/member-access"
import type { RegistrationMembershipType } from "@/lib/membership-config"
import {
  ANNOUNCEMENT_PRIORITY_DURATION_MS,
  isElevatedAnnouncementPriority,
} from "@/lib/announcement-display"

export { isElevatedAnnouncementPriority }

export function generateAnnouncementId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `ANN-${date}-${random}`
}

export function serializeAnnouncement(
  doc: AnnouncementDocument & { createdAt?: Date }
): Announcement {
  const createdAt =
    doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString()

  return {
    id: doc.announcementId,
    title: doc.title,
    content: doc.content,
    date: createdAt.split("T")[0],
    createdAt,
    publishDate: doc.publishDate,
    priority: doc.priority,
    author: doc.author,
    pinned: doc.pinned,
    category: doc.category,
    target: doc.target,
    status: doc.status,
  }
}

export function todayDateString() {
  return new Date().toISOString().split("T")[0]
}

export function getAnnouncementSortTime(
  doc: Pick<AnnouncementDocument, "createdAt" | "publishDate">
) {
  if (doc.createdAt) {
    const createdAt = new Date(doc.createdAt).getTime()
    if (!Number.isNaN(createdAt)) return createdAt
  }
  if (doc.publishDate) {
    const publishDate = new Date(`${doc.publishDate}T00:00:00`).getTime()
    if (!Number.isNaN(publishDate)) return publishDate
  }
  return 0
}

function getElevatedPriorityStart(
  doc: AnnouncementDocument & { createdAt?: Date }
) {
  if (doc.priorityUpdatedAt) {
    const startedAt = new Date(doc.priorityUpdatedAt).getTime()
    if (!Number.isNaN(startedAt)) return startedAt
  }
  if (doc.publishDate) {
    const publishDate = new Date(`${doc.publishDate}T00:00:00`).getTime()
    if (!Number.isNaN(publishDate)) return publishDate
  }
  if (doc.createdAt) {
    const createdAt = new Date(doc.createdAt).getTime()
    if (!Number.isNaN(createdAt)) return createdAt
  }
  return Date.now()
}

export async function expireElevatedAnnouncementPriorities() {
  const cutoff = Date.now() - ANNOUNCEMENT_PRIORITY_DURATION_MS
  const announcements = await AnnouncementModel.find({
    priority: { $in: ["important", "urgent"] },
    status: "published",
  })

  for (const announcement of announcements) {
    if (getElevatedPriorityStart(announcement) <= cutoff) {
      announcement.priority = "normal"
      announcement.pinned = false
      await announcement.save()
    }
  }

  await AnnouncementModel.updateMany(
    {
      pinned: true,
      priority: "normal",
      createdAt: { $lte: new Date(cutoff) },
    },
    { $set: { pinned: false } }
  )

  await AnnouncementModel.updateMany(
    {
      status: "published",
      priority: { $in: ["important", "urgent"] },
      pinned: false,
    },
    { $set: { pinned: true } }
  )
}

type AnnouncementMember = {
  status?: string
  approvalStatus?: string
  membershipType?: RegistrationMembershipType
  approvalDate?: Date | string | null
  applicationDate?: Date | string | null
  accountActive?: boolean
}

function memberIsActive(member: AnnouncementMember) {
  if (!member.approvalStatus || !member.membershipType) return false
  return hasFullMemberAccess({
    approvalStatus: member.approvalStatus,
    membershipType: member.membershipType,
    approvalDate: member.approvalDate,
    applicationDate: member.applicationDate,
    accountActive: member.accountActive,
  })
}

export function isAnnouncementVisibleToMember(
  doc: AnnouncementDocument,
  member?: AnnouncementMember | null
) {
  const today = todayDateString()
  const isPublished =
    doc.status === "published" ||
    (doc.status === "scheduled" && doc.publishDate && doc.publishDate <= today)

  if (!isPublished) return false

  if (!member) return doc.target === "all"

  if (doc.target === "pending") {
    return member.approvalStatus === "pending"
  }

  if (member.approvalStatus !== "approved") return false

  if (doc.target === "all") return true

  if (doc.target === "active") {
    return memberIsActive(member)
  }

  // volunteers / speakers — show to active members until role flags exist
  return memberIsActive(member)
}
