import { NextResponse } from "next/server"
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
