"use client"

import { useEffect } from "react"
import { usePathname } from "next/navigation"

type StoredLog = {
  category?: string
  action?: string
  message?: string
  path?: string
  method?: string
  statusCode?: number
  createdAt?: string
}

function requestPath(input: RequestInfo | URL) {
  if (typeof input === "string") return input
  if (input instanceof URL) return input.pathname
  return input.url
}

export function SystemLogConsole() {
  const pathname = usePathname()

  useEffect(() => {
    console.log("[Activity log]", {
      action: "page_view",
      path: pathname,
      time: new Date().toISOString(),
    })
  }, [pathname])

  useEffect(() => {
    const originalFetch = window.fetch.bind(window)

    window.fetch = async (input, init) => {
      const started = performance.now()
      const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase()
      const path = requestPath(input)

      try {
        const response = await originalFetch(input, init)
        const durationMs = Math.round(performance.now() - started)
        const entry = {
          action: "api_request",
          method,
          path,
          statusCode: response.status,
          durationMs,
        }

        if (!response.ok) {
          console.error("[Error log]", entry)
        } else if (method !== "GET" && !path.includes("/api/admin/logs")) {
          console.log("[Activity log]", entry)
        }

        return response
      } catch (error) {
        console.error("[Error log]", {
          action: "api_request_failed",
          method,
          path,
          message: error instanceof Error ? error.message : String(error),
        })
        throw error
      }
    }

    const onError = (event: ErrorEvent) => {
      console.error("[Error log]", {
        action: "client_error",
        message: event.message,
        path: window.location.pathname,
      })
    }

    const onRejection = (event: PromiseRejectionEvent) => {
      console.error("[Error log]", {
        action: "unhandled_rejection",
        message:
          event.reason instanceof Error
            ? event.reason.message
            : String(event.reason),
        path: window.location.pathname,
      })
    }

    window.addEventListener("error", onError)
    window.addEventListener("unhandledrejection", onRejection)

    return () => {
      window.fetch = originalFetch
      window.removeEventListener("error", onError)
      window.removeEventListener("unhandledrejection", onRejection)
    }
  }, [])

  useEffect(() => {
    if (!pathname.startsWith("/admin")) return

    void fetch("/api/admin/logs")
      .then(async (response) => {
        if (!response.ok) return
        const data = (await response.json()) as {
          activity?: StoredLog[]
          errors?: StoredLog[]
        }
        console.group("[Activity log]")
        for (const log of data.activity ?? []) {
          console.log(log)
        }
        console.groupEnd()
        console.group("[Error log]")
        for (const log of data.errors ?? []) {
          console.error(log)
        }
        console.groupEnd()
      })
      .catch((error) => {
        console.error("[Error log]", {
          action: "load_system_logs_failed",
          message: error instanceof Error ? error.message : String(error),
        })
      })
  }, [pathname])

  return null
}
