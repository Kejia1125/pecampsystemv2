import { createHash, randomBytes } from "crypto"

export const INVITE_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000

export function generateInviteToken() {
  return randomBytes(32).toString("hex")
}

export function hashInviteToken(token: string) {
  return createHash("sha256").update(token).digest("hex")
}

export function getAppUrl(request: Request) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "")
  return new URL(request.url).origin
}
