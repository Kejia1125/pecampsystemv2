import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventApplicationModel } from "@/lib/models/event-application"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { serializeEvent, serializeMemberEventApplication } from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"

type RouteContext = { params: Promise<{ applicationId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { applicationId } = await context.params
    await connectDB()

    const ic = normalizeIcPassport(session.icPassport)
    const application = await EventApplicationModel.findOne({
      applicationId,
      applicantIcPassport: { $in: [session.icPassport, ic] },
    }).lean()

    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    const eventDoc = application.eventId
      ? await EventModel.findOne({ eventId: application.eventId }).lean()
      : application.type === "new_event"
        ? await EventModel.findOne({ sourceApplicationId: application.applicationId }).lean()
        : null

    const event = eventDoc
      ? (await applyLiveRegistrationCounts([serializeEvent(eventDoc)]))[0]
      : null

    let participation: Array<{
      id: string
      memberName: string
      institution: string
      role: "attendee" | "speaker" | "volunteer"
      status: string
      recordedAt: string
      details?: string
    }> = []

    if (application.type === "new_event" && application.status === "approved" && event) {
      const [registrations, relatedApplications, memberIndex] = await Promise.all([
        EventRegistrationModel.find({ eventId: event.id }).lean(),
        EventApplicationModel.find({
          eventId: event.id,
          type: { $in: ["speaker", "volunteer"] },
        }).lean(),
        getMemberSearchIndex(),
      ])

      participation = [
        ...registrations.map((registration) => {
          const profile = lookupMemberSearchProfile(memberIndex, registration.icPassport)
          return {
            id: `${registration.eventId}-${registration.memberName}-attendee`,
            memberName: registration.memberName,
            institution: profile?.institution ?? "",
            role: "attendee" as const,
            status: registration.status,
            recordedAt:
              registration.registeredAt instanceof Date
                ? registration.registeredAt.toISOString()
                : String(registration.registeredAt ?? ""),
          }
        }),
        ...relatedApplications.map((related) => {
          const profile = lookupMemberSearchProfile(
            memberIndex,
            related.applicantIcPassport
          )
          return {
            id: related.applicationId,
            memberName: related.applicantName,
            institution: profile?.institution ?? "",
            role: related.type as "speaker" | "volunteer",
            status: related.status,
            recordedAt:
              related.submittedAt instanceof Date
                ? related.submittedAt.toISOString()
                : String(related.submittedAt ?? ""),
            details:
              related.type === "speaker"
                ? related.speakerTopic
                : related.volunteerRole,
          }
        }),
      ].sort(
        (left, right) =>
          new Date(right.recordedAt).getTime() - new Date(left.recordedAt).getTime()
      )
    }

    return NextResponse.json({
      application: serializeMemberEventApplication(application, eventDoc),
      event,
      participation,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load application details"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
