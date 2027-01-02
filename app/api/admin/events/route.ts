import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventModel } from "@/lib/models/event"
import { generateEventId, serializeEvent } from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import type { EventStatus, EventType } from "@/lib/types"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { isPastDate } from "@/lib/date-format"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const events = await EventModel.find().sort({ date: -1 }).lean()
    return NextResponse.json(
      await applyLiveRegistrationCounts(events.map((event) => serializeEvent(event)))
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load events"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const {
      title,
      description,
      date,
      endDate,
      time,
      endTime,
      location,
      type,
      capacity,
      status,
      recruitSpeakers,
      recruitVolunteers,
    } = body

    if (
      !title?.trim() ||
      !description?.trim() ||
      !date ||
      !time?.trim() ||
      !location?.trim() ||
      !type ||
      !capacity
    ) {
      return NextResponse.json(
        {
          error:
            "Title, description, date, time, location, type, and capacity are required",
        },
        { status: 400 }
      )
    }

    if (isPastDate(date) || isPastDate(endDate || date)) {
      return NextResponse.json(
        { error: "Event hosting cannot use a date that has already passed" },
        { status: 400 }
      )
    }

    await connectDB()

    const event = await EventModel.create({
      eventId: generateEventId(),
      title: title.trim(),
      description: description.trim(),
      date,
      endDate: endDate || date,
      time: time.trim(),
      endTime: endTime?.trim() || undefined,
      location: location.trim(),
      type: type as EventType,
      status: (status as EventStatus) ?? "upcoming",
      capacity: Number(capacity),
      registered: 0,
      speakers: [],
      recruitSpeakers: Boolean(recruitSpeakers),
      recruitVolunteers: Boolean(recruitVolunteers),
      hostName: "PECAMP",
      hostIcPassport: undefined,
      coHosts: [],
    })

    return NextResponse.json(serializeEvent(event), { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
