import pino, { type Logger, type LoggerOptions } from "pino"

const REDACT_PATHS = [
  "password",
  "token",
  "authorization",
  "apiKey",
  "api_key",
  "*.password",
  "*.token",
  "*.authorization",
  "*.apiKey",
  "*.api_key",
  "*.*.password",
  "*.*.token",
  "*.*.authorization",
  "*.*.apiKey",
  "*.*.api_key",
  "headers.authorization",
  "headers.Authorization",
  "req.headers.authorization",
  "request.headers.authorization",
]

const loggerOptions: LoggerOptions = {
  level: process.env.LOG_LEVEL ?? "info",
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: REDACT_PATHS,
    censor: "[Redacted]",
  },
  formatters: {
    level(label) {
      return { level: label }
    },
  },
}

function createLogger(): Logger {
  if (process.env.NODE_ENV === "production") {
    return pino(loggerOptions)
  }

  try {
    // Keep pino-pretty out of the production runtime bundle.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pretty = require("pino-pretty") as typeof import("pino-pretty")
    return pino(
      loggerOptions,
      pretty({
        colorize: true,
        translateTime: "SYS:yyyy-mm-dd'T'HH:MM:ss.l",
        ignore: "pid,hostname",
        singleLine: false,
      })
    )
  } catch {
    return pino(loggerOptions)
  }
}

export const logger = createLogger()

export function serializeError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    }
  }

  return {
    name: "UnknownError",
    message: String(error),
    stack: undefined,
  }
}
