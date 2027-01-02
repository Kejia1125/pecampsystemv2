import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { serializeEvent } from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import type { EventStatus, EventType } from "@/lib/types"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { isPastDate } from "@/lib/date-format"
import { cancelEventRecord } from "@/lib/event-cancel"
import { getPendingEventUpdate, rejectPendingEventUpdates, serializeEventUpdateRequest } from "@/lib/event-update"

type RouteContext = { params: Promise<{ eventId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { eventId } = await context.params
    await connectDB()

    const event = await EventModel.findOne({ eventId }).lean()
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    const pendingUpdate = await getPendingEventUpdate(eventId)
    return NextResponse.json({
      ...serializeEvent(event),
      pendingUpdate: pendingUpdate
        ? serializeEventUpdateRequest(pendingUpdate)
        : null,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { eventId } = await context.params
    const body = await request.json()

    await connectDB()

    const event = await EventModel.findOne({ eventId })
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    if (body.status === "cancelled") {
      const cancelled = await cancelEventRecord(eventId)
      if (!cancelled) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 })
      }
      return NextResponse.json(serializeEvent(cancelled))
    }

    const originalDate = event.date
    const originalEndDate = event.endDate

    const allowedFields = [
      "title",
      "description",
      "date",
      "endDate",
      "time",
      "endTime",
      "location",
      "type",
      "status",
      "capacity",
      "image",
      "recruitSpeakers",
      "recruitVolunteers",
    ] as const

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (field === "capacity") {
          event.capacity = Number(body.capacity)
        } else if (field === "type") {
          event.type = body.type as EventType
        } else if (field === "status") {
          event.status = body.status as EventStatus
        } else if (field === "recruitSpeakers" || field === "recruitVolunteers") {
          event[field] = Boolean(body[field])
        } else {
          event[field] = body[field]
        }
      }
    }

    if (!event.description?.trim() || !event.time?.trim() || !event.endTime?.trim() || !event.location?.trim()) {
      return NextResponse.json(
        { error: "Description, start time, end time, and location are required" },
        { status: 400 }
      )
    }

    if (
      (event.date !== originalDate && isPastDate(event.date)) ||
      (event.endDate !== originalEndDate && isPastDate(event.endDate))
    ) {
      return NextResponse.json(
        { error: "Event hosting cannot use a date that has already passed" },
        { status: 400 }
      )
    }

    await event.save()
    await rejectPendingEventUpdates(event.eventId, "Superseded by admin update")
    return NextResponse.json(serializeEvent(event))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { eventId } = await context.params
    await connectDB()

    const event = await EventModel.findOneAndDelete({ eventId })
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    await EventRegistrationModel.deleteMany({ eventId })

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
