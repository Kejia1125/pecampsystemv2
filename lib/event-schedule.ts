import { isEventHistory } from "@/lib/event-history"
import type { EventStatus } from "@/lib/types"

type EventWindowInput = {
  date: string
  endDate?: string
  time?: string
  endTime?: string
}

function normalizeTime(value?: string) {
  const raw = (value ?? "").trim()
  if (!raw) return "00:00:00"

  const twelveHour = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)$/i)
  if (twelveHour) {
    let hours = Number(twelveHour[1])
    const minutes = twelveHour[2]
    const seconds = twelveHour[3] ?? "00"
    const period = twelveHour[4].toUpperCase()
    if (period === "PM" && hours < 12) hours += 12
    if (period === "AM" && hours === 12) hours = 0
    return `${String(hours).padStart(2, "0")}:${minutes}:${seconds}`
  }

  const twentyFourHour = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/)
  if (twentyFourHour) {
    return `${twentyFourHour[1].padStart(2, "0")}:${twentyFourHour[2]}:${twentyFourHour[3] ?? "00"}`
  }

  return "00:00:00"
}

export function getEventTimeWindow(event: EventWindowInput) {
  const start = new Date(`${event.date}T${normalizeTime(event.time)}`)
  const endDate = event.endDate || event.date
  const end = new Date(`${endDate}T${normalizeTime(event.endTime || event.time)}`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return null
  }
  if (end.getTime() <= start.getTime()) {
    return {
      start,
      end: new Date(start.getTime() + 60 * 60 * 1000),
    }
  }
  return { start, end }
}

export function eventsOverlap(a: EventWindowInput, b: EventWindowInput) {
  const first = getEventTimeWindow(a)
  const second = getEventTimeWindow(b)
  if (!first || !second) return false
  return first.start < second.end && second.start < first.end
}

export function getEventDisplayStatus(event: {
  status: string
  date: string
  endDate?: string
}): EventStatus {
  if (event.status === "cancelled") return "cancelled"
  if (isEventHistory(event)) return "completed"
  if (event.status === "ongoing") return "ongoing"
  return (event.status as EventStatus) || "upcoming"
}
