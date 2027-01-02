import { connectDB } from "@/lib/mongodb"
import { logger } from "@/lib/logger"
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

function sanitize(value?: string, maxLength = 500) {
  if (!value) return undefined
  return value.replace(/\s+/g, " ").trim().slice(0, maxLength)
}

function sanitizeDetails(value?: string, maxLength = 8000) {
  if (!value) return undefined
  return value.trim().slice(0, maxLength)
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
    details: sanitizeDetails(input.details),
  }

  const payload = {
    category: entry.category,
    action: entry.action,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    path: entry.path,
    method: entry.method,
    statusCode: entry.statusCode,
    details: entry.details,
  }

  if (entry.level === "error" || entry.category === "error") {
    logger.error(payload, entry.message)
  } else if (entry.level === "warning") {
    logger.warn(payload, entry.message)
  } else {
    logger.info(payload, entry.message)
  }

  try {
    await connectDB()
    await SystemLogModel.create(entry)
  } catch (error) {
    logger.error(
      {
        action: "system_log_store_failed",
        err: error,
        stack: error instanceof Error ? error.stack : undefined,
        message: error instanceof Error ? error.message : String(error),
      },
      "Failed to store system log"
    )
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
