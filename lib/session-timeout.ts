export const SESSION_COOKIE = "pecamp_session"
export const LAST_ACTIVITY_COOKIE = "pecamp_last_activity"
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000
export const IDLE_WARNING_MS = 2 * 60 * 1000
export const LIVE_UPDATE_INTERVAL_MS = 5000

export function isIdleExpired(lastActivity: string | undefined | null, now = Date.now()) {
  if (!lastActivity) return false
  const timestamp = Number(lastActivity)
  if (!Number.isFinite(timestamp) || timestamp <= 0) return true
  return now - timestamp > IDLE_TIMEOUT_MS
}

export function lastActivityCookieOptions(secure = false) {
  return {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  }
}

export function isHttpsRequest(forwardedProto?: string | null, requestProtocol?: string | null) {
  const proto = (forwardedProto ?? requestProtocol ?? "").split(",")[0].trim().replace(":", "")
  if (proto) return proto === "https"
  return (process.env.APP_URL ?? "http://localhost:3000").startsWith("https://")
}
