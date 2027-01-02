import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { EventUpdateRequestModel } from "@/lib/models/event-update-request"
import { EventModel } from "@/lib/models/event"
import { serializeEventUpdateRequest } from "@/lib/event-update"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const requests = await EventUpdateRequestModel.find()
      .sort({ submittedAt: -1 })
      .lean()
    const eventIds = [...new Set(requests.map((request) => request.eventId))]
    const events = await EventModel.find({ eventId: { $in: eventIds } })
      .select("eventId title")
      .lean()
    const titleById = new Map(events.map((event) => [event.eventId, event.title]))

    return NextResponse.json(
      requests.map((request) => ({
        ...serializeEventUpdateRequest(request),
        eventTitle: titleById.get(request.eventId) ?? request.proposedTitle,
      }))
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load event updates"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
