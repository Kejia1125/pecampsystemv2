import type { Announcement } from "@/lib/types"

export const ANNOUNCEMENT_PRIORITY_DURATION_MS = 7 * 24 * 60 * 60 * 1000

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

const PRIORITY_RANK: Record<string, number> = {
  urgent: 0,
  important: 1,
  normal: 2,
}

export type AnnouncementTimeSort = "default" | "nearest" | "oldest"

export function compareAnnouncementsByNearest(a: Announcement, b: Announcement) {
  const now = Date.now()
  const aDistance = Math.abs(now - getAnnouncementTimestamp(a))
  const bDistance = Math.abs(now - getAnnouncementTimestamp(b))
  if (aDistance !== bDistance) return aDistance - bDistance
  return getAnnouncementTimestamp(b) - getAnnouncementTimestamp(a)
}

export function compareAnnouncementsByOldest(a: Announcement, b: Announcement) {
  return getAnnouncementTimestamp(a) - getAnnouncementTimestamp(b)
}

export function compareAnnouncementsForDisplay(a: Announcement, b: Announcement) {
  const aRank = PRIORITY_RANK[a.priority] ?? PRIORITY_RANK.normal
  const bRank = PRIORITY_RANK[b.priority] ?? PRIORITY_RANK.normal
  if (aRank !== bRank) return aRank - bRank
  if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1
  return compareAnnouncementsByNearest(a, b)
}

export function compareAnnouncementsByTimeSort(
  a: Announcement,
  b: Announcement,
  sort: AnnouncementTimeSort
) {
  if (sort === "oldest") return compareAnnouncementsByOldest(a, b)
  if (sort === "nearest") return compareAnnouncementsByNearest(a, b)
  return compareAnnouncementsForDisplay(a, b)
}
