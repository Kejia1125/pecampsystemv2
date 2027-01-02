export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logger, serializeError } = await import("@/lib/logger")
    const globalState = globalThis as typeof globalThis & {
      __pecampProcessErrorHandlers?: boolean
    }

    if (!globalState.__pecampProcessErrorHandlers) {
      globalState.__pecampProcessErrorHandlers = true

      process.on("uncaughtException", (error) => {
        const serialized = serializeError(error)
        logger.error(
          { err: serialized, stack: serialized.stack },
          "Unhandled server exception"
        )
      })

      process.on("unhandledRejection", (reason) => {
        const serialized = serializeError(reason)
        logger.error(
          { err: serialized, stack: serialized.stack },
          "Unhandled server promise rejection"
        )
      })
    }

    const { startMembershipReminderScheduler } = await import(
      "@/lib/membership-reminders"
    )
    const { startAnnouncementEmailScheduler } = await import(
      "@/lib/announcement-email"
    )
    startMembershipReminderScheduler()
    startAnnouncementEmailScheduler()
  }
}

export async function onRequestError(
  error: unknown,
  request: { path: string; method: string }
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return

  const { logger, serializeError } = await import("@/lib/logger")
  const serialized = serializeError(error)
  logger.error(
    {
      err: serialized,
      stack: serialized.stack,
      path: request.path,
      method: request.method,
    },
    "Unhandled request error"
  )

  const { logSystemError } = await import("@/lib/system-log")
  await logSystemError("request_error", error, {
    path: request.path,
    method: request.method,
  })
}
