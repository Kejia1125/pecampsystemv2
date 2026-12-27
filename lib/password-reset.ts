export const RESET_EXPIRY_MS = 60 * 60 * 1000

export function resetExpired(expiresAt?: Date) {
  return Boolean(expiresAt && expiresAt.getTime() < Date.now())
}
