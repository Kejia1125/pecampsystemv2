import { NextResponse } from "next/server"
import { logger } from "@/lib/logger"
import { withApiActivityLog } from "@/lib/api-activity-log"
import { logSystemError } from "@/lib/system-log"

async function postClientError(request: Request) {
  try {
    const body = (await request.json()) as {
      message?: unknown
      stack?: unknown
      digest?: unknown
      path?: unknown
    }

    const message =
      typeof body.message === "string" && body.message.trim()
        ? body.message.trim()
        : "Unhandled client error"
    const stack = typeof body.stack === "string" ? body.stack : undefined
    const digest = typeof body.digest === "string" ? body.digest : undefined
    const path = typeof body.path === "string" ? body.path : undefined

    const error = new Error(message)
    if (stack) error.stack = stack

    logger.error(
      {
        err: error,
        stack: error.stack,
        digest,
        path,
        source: "client",
      },
      "Unhandled client exception"
    )

    await logSystemError("client_error", error, { path, method: "CLIENT" })

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error(
      {
        err: error,
        stack: error instanceof Error ? error.stack : undefined,
      },
      "Failed to record client error"
    )
    return NextResponse.json({ error: "Failed to record client error" }, { status: 500 })
  }
}

export const POST = withApiActivityLog(postClientError)
