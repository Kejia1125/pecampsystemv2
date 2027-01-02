export const EDIT_WINDOW_MS = 2 * 60 * 1000

export function isWithinEditWindow(createdAt?: string | Date | null) {
  if (!createdAt) return false
  const time = createdAt instanceof Date ? createdAt.getTime() : new Date(createdAt).getTime()
  if (Number.isNaN(time)) return false
  return Date.now() - time <= EDIT_WINDOW_MS
}
