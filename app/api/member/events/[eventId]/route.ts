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
import type { EventType } from "@/lib/types"
import { isPastDate } from "@/lib/date-format"
import { isEventHostedByMember } from "@/lib/event-utils"
import { cancelEventRecord } from "@/lib/event-cancel"
import { isEventHistory } from "@/lib/event-history"
import { EventUpdateRequestModel } from "@/lib/models/event-update-request"
import {
  eventUpdateHasChanges,
  generateEventUpdateRequestId,
  getPendingEventUpdate,
  serializeEventUpdateRequest,
  type EventUpdateProposal,
} from "@/lib/event-update"
import { createAdminEventApplicationNotification } from "@/lib/notification-utils"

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
    const isHost = isEventHostedByMember(event, {
      icPassport: session.icPassport,
      fullName: session.name,
    })
    const [registration, applications, pendingUpdate] = await Promise.all([
      EventRegistrationModel.findOne({
        eventId,
        icPassport: { $in: [session.icPassport, ic] },
        status: "registered",
      }).lean(),
      EventApplicationModel.find({
        eventId,
        applicantIcPassport: { $in: [session.icPassport, ic] },
      }).lean(),
      isHost ? getPendingEventUpdate(eventId) : Promise.resolve(null),
    ])

    return NextResponse.json({
      event: serialized,
      registered: Boolean(registration),
      applications: applications.map((application) =>
        serializeMemberEventApplication(application, event)
      ),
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

    const proposal: EventUpdateProposal = {
      title: String(body.title ?? event.title).trim(),
      description: String(body.description ?? event.description).trim(),
      type: (body.type ?? event.type) as EventType,
      date: String(body.date ?? event.date),
      endDate: String(body.endDate ?? event.endDate ?? body.date ?? event.date),
      time: String(body.time ?? event.time).trim(),
      endTime: String(body.endTime ?? event.endTime ?? "").trim(),
      location: String(body.location ?? event.location).trim(),
      capacity: Number(body.capacity ?? event.capacity),
      recruitSpeakers: Boolean(
        body.recruitSpeakers ?? event.recruitSpeakers
      ),
      recruitVolunteers: Boolean(
        body.recruitVolunteers ?? event.recruitVolunteers
      ),
    }

    if (
      !proposal.title ||
      !proposal.description ||
      !proposal.type ||
      !proposal.date ||
      !proposal.time ||
      !proposal.endTime ||
      !proposal.location ||
      !proposal.capacity
    ) {
      return NextResponse.json(
        { error: "Please fill in all required event fields" },
        { status: 400 }
      )
    }

    const [liveEvent] = await applyLiveRegistrationCounts([serializeEvent(event)])
    if (proposal.capacity < liveEvent.registered) {
      return NextResponse.json(
        { error: "Capacity cannot be lower than the current registration count" },
        { status: 400 }
      )
    }

    if (
      (proposal.date !== event.date && isPastDate(proposal.date)) ||
      (proposal.endDate !== (event.endDate || event.date) &&
        isPastDate(proposal.endDate))
    ) {
      return NextResponse.json(
        { error: "Event hosting cannot use a date that has already passed" },
        { status: 400 }
      )
    }

    if (!eventUpdateHasChanges(event, proposal)) {
      return NextResponse.json(
        { error: "No event changes to submit" },
        { status: 400 }
      )
    }

    const existingPending = await EventUpdateRequestModel.findOne({
      eventId: event.eventId,
      status: "pending",
    })

    const updateRequest = existingPending
      ? existingPending
      : new EventUpdateRequestModel({
          requestId: generateEventUpdateRequestId(),
          eventId: event.eventId,
          hostIcPassport: member.icPassport,
          hostName: member.fullName,
        })

    updateRequest.hostIcPassport = member.icPassport
    updateRequest.hostName = member.fullName
    updateRequest.status = "pending"
    updateRequest.proposedTitle = proposal.title
    updateRequest.proposedDescription = proposal.description
    updateRequest.proposedType = proposal.type
    updateRequest.proposedDate = proposal.date
    updateRequest.proposedEndDate = proposal.endDate
    updateRequest.proposedTime = proposal.time
    updateRequest.proposedEndTime = proposal.endTime
    updateRequest.proposedLocation = proposal.location
    updateRequest.proposedCapacity = proposal.capacity
    updateRequest.proposedRecruitSpeakers = proposal.recruitSpeakers
    updateRequest.proposedRecruitVolunteers = proposal.recruitVolunteers
    updateRequest.submittedAt = new Date()
    updateRequest.rejectionReason = undefined
    updateRequest.reviewedAt = undefined
    await updateRequest.save()

    after(() =>
      createAdminEventApplicationNotification({
        applicationId: updateRequest.requestId,
        memberName: member.fullName,
        message: `${member.fullName} submitted event changes for "${event.title}" (${updateRequest.requestId}).`,
      })
    )

    return NextResponse.json({
      success: true,
      pendingApproval: true,
      event: serializeEvent(event),
      pendingUpdate: serializeEventUpdateRequest(updateRequest),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update event"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
