import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { EventApplicationModel } from "@/lib/models/event-application"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"

export type EventParticipationRole = "attendee" | "speaker" | "volunteer"

export async function GET(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const { searchParams } = new URL(request.url)
    const eventId = searchParams.get("eventId")?.trim() || undefined

    const eventQuery = eventId ? { eventId } : {}
    const [events, registrations, applications, memberIndex] = await Promise.all([
      EventModel.find(eventQuery).lean(),
      EventRegistrationModel.find(eventId ? { eventId } : {}).lean(),
      EventApplicationModel.find({
        ...(eventId ? { eventId } : {}),
        type: { $in: ["speaker", "volunteer"] },
      }).lean(),
      getMemberSearchIndex(),
    ])

    const eventById = new Map(events.map((event) => [event.eventId, event]))
    const records = []

    for (const registration of registrations) {
      const event = eventById.get(registration.eventId)
      if (!event) continue
      const profile = lookupMemberSearchProfile(memberIndex, registration.icPassport)
      records.push({
        id: `${registration.eventId}-${registration.icPassport}-attendee`,
        eventId: event.eventId,
        eventTitle: event.title,
        eventDate: event.date,
        eventStatus: event.status,
        memberName: registration.memberName,
        memberEmail: registration.memberEmail || profile?.email || "",
        memberPhone: profile?.phone || "",
        icPassport: registration.icPassport,
        memberId: profile?.memberId ?? null,
        certificateNumber: profile?.certificateNumber ?? null,
        institution: profile?.institution ?? "",
        role: "attendee" as const,
        status: registration.status,
        recordedAt: registration.registeredAt,
      })
    }

    for (const application of applications) {
      const event = application.eventId
        ? eventById.get(application.eventId)
        : undefined
      if (eventId && !event) continue
      const profile = lookupMemberSearchProfile(
        memberIndex,
        application.applicantIcPassport
      )
      records.push({
        id: application.applicationId,
        eventId: application.eventId ?? "",
        eventTitle: event?.title ?? application.eventTitle,
        eventDate: event?.date ?? "",
        eventStatus: event?.status ?? "",
        memberName: application.applicantName,
        memberEmail: application.applicantEmail || profile?.email || "",
        memberPhone: application.applicantPhone || profile?.phone || "",
        icPassport: application.applicantIcPassport,
        memberId: profile?.memberId ?? null,
        certificateNumber: profile?.certificateNumber ?? null,
        institution: profile?.institution ?? "",
        role: application.type as "speaker" | "volunteer",
        status: application.status,
        recordedAt: application.submittedAt,
        details:
          application.type === "speaker"
            ? application.speakerTopic
            : application.volunteerRole,
      })
    }

    records.sort(
      (left, right) =>
        new Date(right.recordedAt).getTime() - new Date(left.recordedAt).getTime()
    )

    return NextResponse.json({
      records,
      summary: {
        attendees: records.filter(
          (record) => record.role === "attendee" && record.status === "registered"
        ).length,
        speakers: records.filter(
          (record) => record.role === "speaker" && record.status === "approved"
        ).length,
        volunteers: records.filter(
          (record) => record.role === "volunteer" && record.status === "approved"
        ).length,
        events: new Set(records.map((record) => record.eventId).filter(Boolean)).size,
      },
    })
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to load event participation records"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
