import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventApplicationModel } from "@/lib/models/event-application"
import { EventModel } from "@/lib/models/event"
import {
  compareEventApplicationsByPending,
  serializeEventApplication,
  withApplicantContact,
} from "@/lib/event-utils"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import { denyUnlessAdmin } from "@/lib/admin-auth"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const [applications, events] = await Promise.all([
      EventApplicationModel.find().lean(),
      EventModel.find().select("eventId date time location").lean(),
    ])
    const memberIndex = await getMemberSearchIndex()
    const eventById = new Map(events.map((event) => [event.eventId, event]))

    return NextResponse.json(
      applications
        .map((app) => {
          const profile = lookupMemberSearchProfile(memberIndex, app.applicantIcPassport)
          return {
            ...withApplicantContact(
              serializeEventApplication(app, eventById.get(app.eventId ?? "")),
              profile
            ),
            applicantIcPassport: app.applicantIcPassport,
            applicantInstitution: profile?.institution ?? "",
            applicantMembershipNumber: profile?.certificateNumber ?? null,
            applicantApplicationId: profile?.applicationId ?? "",
          }
        })
        .sort(compareEventApplicationsByPending)
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load applications"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
