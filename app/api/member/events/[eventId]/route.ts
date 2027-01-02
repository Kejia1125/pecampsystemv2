import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { EventApplicationModel } from "@/lib/models/event-application"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import {
  serializeEvent,
  serializeMemberEventApplication,
} from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import { requireFullMemberAccess } from "@/lib/member-access"
import { notifyEventParticipants } from "@/lib/event-notify"
import type { EventType } from "@/lib/types"
import { isPastDate } from "@/lib/date-format"
import { isEventHostedByMember } from "@/lib/event-utils"
import { cancelEventRecord } from "@/lib/event-cancel"
import { isEventHistory } from "@/lib/event-history"

type RouteContext = { params: Promise<{ eventId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { eventId } = await context.params
    await connectDB()

    const event = await EventModel.findOne({ eventId }).lean()
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    const ic = normalizeIcPassport(session.icPassport)
    const [serialized] = await applyLiveRegistrationCounts([serializeEvent(event)])
    const [registration, applications] = await Promise.all([
      EventRegistrationModel.findOne({
        eventId,
        icPassport: { $in: [session.icPassport, ic] },
        status: "registered",
      }).lean(),
      EventApplicationModel.find({
        eventId,
        applicantIcPassport: { $in: [session.icPassport, ic] },
      }).lean(),
    ])

    return NextResponse.json({
      event: serialized,
      registered: Boolean(registration),
      applications: applications.map((application) =>
        serializeMemberEventApplication(application, event)
      ),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error
    const member = access.member

    const { eventId } = await context.params
    const body = await request.json()
    await connectDB()

    const event = await EventModel.findOne({ eventId })
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    const originalDate = event.date
    const originalEndDate = event.endDate
    const isHost = isEventHostedByMember(event, member)

    if (!isHost) {
      return NextResponse.json(
        { error: "Only the hosting member can update this event" },
        { status: 403 }
      )
    }

    if (body.status === "cancelled") {
      if (event.status === "cancelled") {
        return NextResponse.json({
          success: true,
          event: serializeEvent(event),
        })
      }
      if (isEventHistory(event) || event.status === "completed") {
        return NextResponse.json(
          { error: "Completed events cannot be cancelled" },
          { status: 400 }
        )
      }
      const cancelled = await cancelEventRecord(event.eventId)
      if (!cancelled) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 })
      }
      return NextResponse.json({
        success: true,
        event: serializeEvent(cancelled),
      })
    }

    if (event.status === "cancelled" || isEventHistory(event)) {
      return NextResponse.json(
        { error: "Cancelled or completed events cannot be updated" },
        { status: 400 }
      )
    }

    const allowedFields = [
      "title",
      "description",
      "date",
      "endDate",
      "time",
      "endTime",
      "location",
      "type",
      "capacity",
    ] as const

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (field === "capacity") {
          event.capacity = Number(body.capacity)
        } else if (field === "type") {
          event.type = body.type as EventType
        } else {
          event[field] = body[field]
        }
      }
    }

    if (
      !event.title?.trim() ||
      !event.description?.trim() ||
      !event.time?.trim() ||
      !event.location?.trim()
    ) {
      return NextResponse.json(
        { error: "Title, description, time, and location are required" },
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

    const notifyMethod = body.notifyMethod as "none" | "message" | "email" | "both" | undefined
    const notifyMessage =
      body.notifyMessage?.toString().trim() ||
      `${event.title} has been updated. Please review the latest event details.`

    if (notifyMethod && notifyMethod !== "none") {
      after(() =>
        notifyEventParticipants({
          eventId: event.eventId,
          eventTitle: event.title,
          message: notifyMessage,
          method: notifyMethod,
        })
      )
    }

    return NextResponse.json({
      success: true,
      event: serializeEvent(event),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
