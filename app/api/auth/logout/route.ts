import { NextResponse } from "next/server"
import { clearSession, getSession } from "@/lib/auth"
import { logAuthEvent } from "@/lib/system-log"

export async function POST(request: Request) {
  const session = await getSession()
  let reason = "logout"
  try {
    const body = await request.json()
    if (body?.reason === "idle") reason = "idle"
  } catch {
    // Logout can be called without a JSON body.
  }

  await clearSession()

  if (session || reason === "idle") {
    await logAuthEvent(
      reason === "idle" ? "session_idle_timeout" : "logout",
      reason === "idle"
        ? `${session?.name ?? "User"} session ended after inactivity`
        : `${session?.name ?? "User"} logged out`,
      {
        actorName: session?.name,
        actorRole: session?.role,
        path: "/api/auth/logout",
        method: "POST",
      }
    )
  }

  return NextResponse.json({ success: true })
}
