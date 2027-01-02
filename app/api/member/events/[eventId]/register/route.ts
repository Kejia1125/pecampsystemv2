import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { getSession } from "@/lib/auth"
import { serializeEvent } from "@/lib/event-utils"
import { requireFullMemberAccess } from "@/lib/member-access"
import { createAdminEventRegistrationNotification } from "@/lib/notification-utils"
import { eventsOverlap } from "@/lib/event-schedule"

type RouteContext = { params: Promise<{ eventId: string }> }

export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { eventId } = await context.params
    await connectDB()

    const event = await EventModel.findOne({ eventId })
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    if (event.status !== "upcoming" && event.status !== "ongoing") {
      return NextResponse.json(
        { error: "Registration is not open for this event" },
        { status: 400 }
      )
    }

    if (event.registered >= event.capacity) {
      return NextResponse.json({ error: "This event is full" }, { status: 409 })
    }

    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error
    const member = access.member

    const existing = await EventRegistrationModel.findOne({
      eventId,
      icPassport: member.icPassport,
      status: "registered",
    })

    if (existing) {
      return NextResponse.json(
        { error: "You are already registered for this event" },
        { status: 409 }
      )
    }

    const otherRegistrations = await EventRegistrationModel.find({
      icPassport: member.icPassport,
      status: "registered",
      eventId: { $ne: eventId },
    }).lean()
    const otherEventIds = otherRegistrations.map((item) => item.eventId)
    if (otherEventIds.length > 0) {
      const otherEvents = await EventModel.find({ eventId: { $in: otherEventIds } }).lean()
      const conflict = otherEvents.find((other) => eventsOverlap(event, other))
      if (conflict) {
        return NextResponse.json(
          {
            error: `This time slot overlaps with ${conflict.title}. You can only register for one event in the same time slot.`,
          },
          { status: 409 }
        )
      }
    }

    await EventRegistrationModel.findOneAndUpdate(
      { eventId, icPassport: member.icPassport },
      {
        eventId,
        icPassport: member.icPassport,
        memberName: member.fullName,
        memberEmail: member.email,
        status: "registered",
        registeredAt: new Date(),
      },
      { upsert: true, new: true }
    )

    event.registered = Math.min(event.registered + 1, event.capacity)
    await event.save()

    return NextResponse.json({
      success: true,
      event: serializeEvent(event),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to register"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { eventId } = await context.params
    await connectDB()

    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error
    const member = access.member

    const registration = await EventRegistrationModel.findOne({
      eventId,
      icPassport: member.icPassport,
      status: "registered",
    })

    if (!registration) {
      return NextResponse.json(
        { error: "You are not registered for this event" },
        { status: 404 }
      )
    }

    registration.status = "cancelled"
    await registration.save()

    const event = await EventModel.findOne({ eventId })
    if (event) {
      event.registered = Math.max(0, event.registered - 1)
      await event.save()
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to cancel registration"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
