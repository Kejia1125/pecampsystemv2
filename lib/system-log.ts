import { connectDB } from "@/lib/mongodb"
import {
  SystemLogModel,
  type SystemLogCategory,
  type SystemLogLevel,
} from "@/lib/models/system-log"

type LogInput = {
  level?: SystemLogLevel
  category: SystemLogCategory
  action: string
  message: string
  actorName?: string
  actorRole?: string
  path?: string
  method?: string
  statusCode?: number
  details?: string
}

function sanitize(value?: string) {
  if (!value) return undefined
  return value.replace(/\s+/g, " ").trim().slice(0, 500)
}

export async function writeSystemLog(input: LogInput) {
  const entry = {
    level: input.level ?? (input.category === "error" ? "error" : "info"),
    category: input.category,
    action: input.action,
    message: sanitize(input.message) ?? input.action,
    actorName: sanitize(input.actorName),
    actorRole: sanitize(input.actorRole),
    path: sanitize(input.path),
    method: sanitize(input.method),
    statusCode: input.statusCode,
    details: sanitize(input.details),
  }

  if (entry.level === "error" || entry.category === "error") {
    console.error("[Error log]", entry)
  } else {
    console.log("[Activity log]", entry)
  }

  try {
    await connectDB()
    await SystemLogModel.create(entry)
  } catch (error) {
    console.error("[Error log]", {
      action: "system_log_store_failed",
      message: error instanceof Error ? error.message : String(error),
    })
  }
}

export async function logSystemActivity(
  action: string,
  message: string,
  extras: Omit<LogInput, "category" | "action" | "message"> = {}
) {
  await writeSystemLog({
    category: "activity",
    action,
    message,
    ...extras,
  })
}

export async function logAuthEvent(
  action: string,
  message: string,
  extras: Omit<LogInput, "category" | "action" | "message"> = {}
) {
  await writeSystemLog({
    category: "auth",
    action,
    message,
    ...extras,
  })
}

export async function logSystemError(
  action: string,
  error: unknown,
  extras: Omit<LogInput, "category" | "action" | "message" | "level"> = {}
) {
  const message = error instanceof Error ? error.message : String(error)
  const details = error instanceof Error ? error.stack : undefined
  await writeSystemLog({
    level: "error",
    category: "error",
    action,
    message,
    details,
    ...extras,
  })
}
