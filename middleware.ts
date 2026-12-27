import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { jwtVerify } from "jose"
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

function cookieSecure(request: NextRequest) {
  return isHttpsRequest(
    request.headers.get("x-forwarded-proto"),
    request.nextUrl.protocol
  )
}

function redirectToLogin(request: NextRequest, reason?: string) {
  const url = new URL("/login", request.url)
  if (reason) url.searchParams.set("reason", reason)
  const response = NextResponse.redirect(url)
  response.cookies.delete(SESSION_COOKIE)
  response.cookies.delete(LAST_ACTIVITY_COOKIE)
  return response
}

async function protectPortal(request: NextRequest, role: "member" | "admin") {
  const token = request.cookies.get(SESSION_COOKIE)?.value
  if (!token) {
    return redirectToLogin(request)
  }

  const lastActivity = request.cookies.get(LAST_ACTIVITY_COOKIE)?.value
  if (isIdleExpired(lastActivity)) {
    return redirectToLogin(request, "idle")
  }

  try {
    const { payload } = await jwtVerify(token, secret)
    if (payload.role !== role) {
      return redirectToLogin(request)
    }
  } catch {
    return redirectToLogin(request)
  }

  const response = NextResponse.next()
  if (!lastActivity) {
    response.cookies.set(
      LAST_ACTIVITY_COOKIE,
      String(Date.now()),
      lastActivityCookieOptions(cookieSecure(request))
    )
  }
  return response
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  if (pathname.startsWith("/member")) {
    return protectPortal(request, "member")
  }

  if (pathname.startsWith("/admin") && pathname !== "/admin") {
    return protectPortal(request, "admin")
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/member/:path*", "/admin/:path*"],
}
