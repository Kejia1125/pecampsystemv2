import bcrypt from "bcryptjs"
import { SignJWT, jwtVerify } from "jose"
import { cookies, headers } from "next/headers"
import {
  LAST_ACTIVITY_COOKIE,
  SESSION_COOKIE,
  isHttpsRequest,
  isIdleExpired,
  lastActivityCookieOptions,
} from "@/lib/session-timeout"
const secret = new TextEncoder().encode(
  process.env.AUTH_SECRET ?? "pecamp-dev-secret-change-in-production"
)

export type SessionPayload = {
  userId: string
  role: "member" | "admin"
  icPassport: string
  name: string
  email?: string
  isSuperAdmin?: boolean
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash)
}

export function normalizeIcPassport(ic: string) {
  return ic.replace(/[\s-]/g, "").trim()
}

async function useSecureSessionCookie() {
  try {
    const headerStore = await headers()
    return isHttpsRequest(headerStore.get("x-forwarded-proto"))
  } catch {
    return isHttpsRequest()
  }
}

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(secret)

  const cookieStore = await cookies()
  const secure = await useSecureSessionCookie()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  })
  cookieStore.set(LAST_ACTIVITY_COOKIE, String(Date.now()), lastActivityCookieOptions(secure))
}

export async function touchSession() {
  const cookieStore = await cookies()
  const secure = await useSecureSessionCookie()
  cookieStore.set(LAST_ACTIVITY_COOKIE, String(Date.now()), lastActivityCookieOptions(secure))
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  const lastActivity = cookieStore.get(LAST_ACTIVITY_COOKIE)?.value
  if (isIdleExpired(lastActivity)) {
    return null
  }

  try {
    const { payload } = await jwtVerify(token, secret)
    return payload as unknown as SessionPayload
  } catch {
    return null
  }
}

export async function clearSession() {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
  cookieStore.delete(LAST_ACTIVITY_COOKIE)
}

export function generateApplicationId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `APP-${date}-${random}`
}

export function generateTransactionId() {
  const random = Math.random().toString(36).slice(2, 10).toUpperCase()
  return `TXN-${Date.now()}-${random}`
}

export function generatePaymentSessionId() {
  const random = Math.random().toString(36).slice(2, 12)
  return `pay_${Date.now()}_${random}`
}

export function generateRenewalId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `REN-${date}-${random}`
}
