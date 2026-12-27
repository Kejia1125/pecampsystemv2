export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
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
  const { logSystemError } = await import("@/lib/system-log")
  await logSystemError("request_error", error, {
    path: request.path,
    method: request.method,
  })
}
