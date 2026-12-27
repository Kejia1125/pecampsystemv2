"use client"

import * as React from "react"
import { toast } from "sonner"
import {
  IDLE_TIMEOUT_MS,
  IDLE_WARNING_MS,
} from "@/lib/session-timeout"

const ACTIVITY_EVENTS = ["click", "keydown", "mousemove", "scroll", "touchstart"] as const
const PING_INTERVAL_MS = 60 * 1000

export function IdleSessionGuard() {
  const lastActivityRef = React.useRef(Date.now())
  const lastPingRef = React.useRef(0)
  const warnedRef = React.useRef(false)
  const loggingOutRef = React.useRef(false)

  const logoutIdle = React.useCallback(async () => {
    if (loggingOutRef.current) return
    loggingOutRef.current = true
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "idle" }),
      })
    } catch {
      // Continue to the login page even if logout request fails.
    }
    window.location.href = "/login?reason=idle"
  }, [])

  const pingActivity = React.useCallback(async () => {
    const now = Date.now()
    if (now - lastPingRef.current < PING_INTERVAL_MS) return
    lastPingRef.current = now
    try {
      const res = await fetch("/api/auth/activity", { method: "POST" })
      if (res.status === 401) {
        await logoutIdle()
      }
    } catch {
      // Keep the local timer running if the activity ping fails.
    }
  }, [logoutIdle])

  React.useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now()
      warnedRef.current = false
      void pingActivity()
    }

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, markActive, { passive: true })
    }

    const timer = window.setInterval(() => {
      const idleFor = Date.now() - lastActivityRef.current
      if (idleFor >= IDLE_TIMEOUT_MS) {
        void logoutIdle()
        return
      }
      if (!warnedRef.current && idleFor >= IDLE_TIMEOUT_MS - IDLE_WARNING_MS) {
        warnedRef.current = true
        toast.warning("Your session will end soon due to inactivity.")
      }
    }, 5000)

    void pingActivity()

    return () => {
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, markActive)
      }
      window.clearInterval(timer)
    }
  }, [logoutIdle, pingActivity])

  return null
}
