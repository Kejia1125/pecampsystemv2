import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { EventApplicationModel } from "@/lib/models/event-application"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import {
  serializeEvent,
  serializeMemberEventApplication,
  generateEventApplicationId,
  compareEventApplicationsByTime,
} from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import { createAdminEventApplicationNotification } from "@/lib/notification-utils"
import { requireFullMemberAccess } from "@/lib/member-access"
import { ensureEventHostFields } from "@/lib/event-host"
import { isPastDate } from "@/lib/date-format"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()
    await ensureEventHostFields()

    const ic = normalizeIcPassport(session.icPassport)
    const [events, registrations, applications] = await Promise.all([
      EventModel.find().sort({ date: 1 }).lean(),
      EventRegistrationModel.find({
        icPassport: { $in: [session.icPassport, ic] },
        status: "registered",
      }).lean(),
      EventApplicationModel.find({
        applicantIcPassport: { $in: [session.icPassport, ic] },
      }).lean(),
    ])

    const eventById = new Map(events.map((event) => [event.eventId, event]))
    const eventBySourceApplicationId = new Map(
      events
        .filter((event) => event.sourceApplicationId)
        .map((event) => [event.sourceApplicationId as string, event])
    )

    return NextResponse.json({
      events: await applyLiveRegistrationCounts(
        events.map((event) => serializeEvent(event))
      ),
      registeredEventIds: registrations.map((r) => r.eventId),
      applications: applications
        .map((app) =>
          serializeMemberEventApplication(
            app,
            eventById.get(app.eventId ?? "") ??
              eventBySourceApplicationId.get(app.applicationId)
          )
        )
        .sort(compareEventApplicationsByTime),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load events"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { type } = body

    if (!type) {
      return NextResponse.json({ error: "Application type is required" }, { status: 400 })
    }

    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error
    const member = access.member

    if (type === "new_event") {
      const {
        title,
        description,
        proposedType,
        date,
        time,
        endTime,
        location,
        capacity,
        recruitSpeakers,
        recruitVolunteers,
      } = body
      if (
        !title?.trim() ||
        !description?.trim() ||
        !proposedType ||
        !date ||
        !time?.trim() ||
        !endTime?.trim() ||
        !location?.trim() ||
        !capacity
      ) {
        return NextResponse.json(
          {
            error:
              "Title, description, type, date, start time, end time, location, and capacity are required for new event proposals",
          },
          { status: 400 }
        )
      }

      if (isPastDate(date)) {
        return NextResponse.json(
          { error: "Event hosting cannot use a date that has already passed" },
          { status: 400 }
        )
      }

      const application = await EventApplicationModel.create({
        applicationId: generateEventApplicationId(),
        eventTitle: title.trim(),
        applicantIcPassport: member.icPassport,
        applicantName: member.fullName,
        applicantEmail: member.email,
        type: "new_event",
        status: "pending",
        details: `Type: ${proposedType}, Location: ${location.trim()}`,
        proposedTitle: title.trim(),
        proposedDescription: description.trim(),
        proposedType,
        proposedDate: date,
        proposedTime: time.trim(),
        proposedEndTime: endTime.trim(),
        proposedLocation: location.trim(),
        proposedCapacity: Number(capacity),
        proposedRecruitSpeakers: Boolean(recruitSpeakers),
        proposedRecruitVolunteers: Boolean(recruitVolunteers),
      })

      after(() =>
        createAdminEventApplicationNotification({
          applicationId: application.applicationId,
          memberName: member.fullName,
          message: `${member.fullName} proposed a new event: "${title.trim()}" (${application.applicationId}).`,
        })
      )

      return NextResponse.json(serializeMemberEventApplication(application), { status: 201 })
    }

    const { eventId } = body
    if (!eventId) {
      return NextResponse.json({ error: "Event ID is required" }, { status: 400 })
    }

    const event = await EventModel.findOne({ eventId })
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    if (event.status === "cancelled" || event.status === "completed") {
      return NextResponse.json(
        { error: "Applications are closed for this event" },
        { status: 400 }
      )
    }

    if (type === "speaker") {
      if (!event.recruitSpeakers) {
        return NextResponse.json(
          { error: "This event is not recruiting speakers" },
          { status: 400 }
        )
      }

      const existingSpeaker = await EventApplicationModel.findOne({
        eventId,
        applicantIcPassport: member.icPassport,
        type: "speaker",
        status: { $in: ["pending", "approved"] },
      })
      if (existingSpeaker) {
        return NextResponse.json(
          { error: "You have already applied as a speaker for this event" },
          { status: 409 }
        )
      }

      const { topic, bio, experience, phone } = body
      if (!topic) {
        return NextResponse.json({ error: "Speaker topic is required" }, { status: 400 })
      }
      const contactPhone = String(phone ?? member.phone ?? "").trim()
      if (!contactPhone) {
        return NextResponse.json({ error: "Contact number is required" }, { status: 400 })
      }

      const application = await EventApplicationModel.create({
        applicationId: generateEventApplicationId(),
        eventId,
        eventTitle: event.title,
        applicantIcPassport: member.icPassport,
        applicantName: member.fullName,
        applicantEmail: member.email,
        applicantPhone: contactPhone,
        type: "speaker",
        status: "pending",
        details: `Topic: ${topic}`,
        speakerTopic: topic,
        speakerBio: bio,
        speakerExperience: experience,
      })

      after(() =>
        createAdminEventApplicationNotification({
          applicationId: application.applicationId,
          memberName: member.fullName,
          message: `${member.fullName} applied as speaker for "${event.title}" (${application.applicationId}).`,
        })
      )

      return NextResponse.json(serializeMemberEventApplication(application, event), { status: 201 })
    }

    if (type === "volunteer") {
      if (!event.recruitVolunteers) {
        return NextResponse.json(
          { error: "This event is not recruiting volunteers" },
          { status: 400 }
        )
      }

      const existingVolunteer = await EventApplicationModel.findOne({
        eventId,
        applicantIcPassport: member.icPassport,
        type: "volunteer",
        status: { $in: ["pending", "approved"] },
      })
      if (existingVolunteer) {
        return NextResponse.json(
          { error: "You have already applied as a volunteer for this event" },
          { status: 409 }
        )
      }

      const { role, availability, skills, phone } = body
      if (!role) {
        return NextResponse.json({ error: "Volunteer role is required" }, { status: 400 })
      }
      const contactPhone = String(phone ?? member.phone ?? "").trim()
      if (!contactPhone) {
        return NextResponse.json({ error: "Contact number is required" }, { status: 400 })
      }

      const application = await EventApplicationModel.create({
        applicationId: generateEventApplicationId(),
        eventId,
        eventTitle: event.title,
        applicantIcPassport: member.icPassport,
        applicantName: member.fullName,
        applicantEmail: member.email,
        applicantPhone: contactPhone,
        type: "volunteer",
        status: "pending",
        details: `Role: ${role}`,
        volunteerRole: role,
        volunteerAvailability: availability,
        volunteerSkills: skills,
      })

      after(() =>
        createAdminEventApplicationNotification({
          applicationId: application.applicationId,
          memberName: member.fullName,
          message: `${member.fullName} applied as volunteer for "${event.title}" (${application.applicationId}).`,
        })
      )

      return NextResponse.json(serializeMemberEventApplication(application, event), { status: 201 })
    }

    return NextResponse.json({ error: "Invalid application type" }, { status: 400 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to submit application"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
