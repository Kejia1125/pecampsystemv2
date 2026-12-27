import type { Announcement, AnnouncementPriority } from "@/lib/types"

export const ANNOUNCEMENT_PRIORITY_DURATION_MS = 7 * 24 * 60 * 60 * 1000

const PRIORITY_RANK: Record<AnnouncementPriority, number> = {
  urgent: 2,
  important: 1,
  normal: 0,
}

export function isElevatedAnnouncementPriority(priority?: string) {
  return priority === "important" || priority === "urgent"
}

export function getAnnouncementTimestamp(announcement: {
  createdAt?: string
  date: string
}) {
  const value = announcement.createdAt || announcement.date
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? 0 : time
}

export function isAnnouncementWithinPriorityWindow(announcement: {
  createdAt?: string
  date: string
}) {
  const time = getAnnouncementTimestamp(announcement)
  if (!time) return false
  return Date.now() - time < ANNOUNCEMENT_PRIORITY_DURATION_MS
}

export function isAnnouncementHighlighted(announcement: Announcement) {
  if (!isAnnouncementWithinPriorityWindow(announcement)) return false
  return announcement.pinned || isElevatedAnnouncementPriority(announcement.priority)
}

export function compareAnnouncementsForDisplay(a: Announcement, b: Announcement) {
  const aElevated = isElevatedAnnouncementPriority(a.priority) ? 1 : 0
  const bElevated = isElevatedAnnouncementPriority(b.priority) ? 1 : 0
  if (aElevated !== bElevated) return bElevated - aElevated

  if (aElevated && bElevated && a.priority !== b.priority) {
    return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]
  }

  return getAnnouncementTimestamp(b) - getAnnouncementTimestamp(a)
}
