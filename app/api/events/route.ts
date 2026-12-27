import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventModel } from "@/lib/models/event"
import { serializeEvent } from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import type { EventStatus, EventType } from "@/lib/types"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const status = searchParams.get("status") as EventStatus | "all" | null
    const type = searchParams.get("type") as EventType | "all" | null
    const search = searchParams.get("search")?.trim().toLowerCase()
    const limitParam = searchParams.get("limit")
    const limit = limitParam ? parseInt(limitParam, 10) : undefined

    await connectDB()

    const filter: Record<string, unknown> = {}
    if (status && status !== "all") {
      filter.status = status
    }
    if (type && type !== "all") {
      filter.type = type
    }

    let events = await EventModel.find(filter).sort({ date: 1 }).lean()

    if (search) {
      events = events.filter(
        (event) =>
          event.title.toLowerCase().includes(search) ||
          event.description.toLowerCase().includes(search)
      )
    }

    if (limit && limit > 0) {
      events = events.slice(0, limit)
    }

    return NextResponse.json(
      await applyLiveRegistrationCounts(events.map((event) => serializeEvent(event)))
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load events"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
