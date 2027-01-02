import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { EventUpdateRequestModel } from "@/lib/models/event-update-request"
import { EventModel } from "@/lib/models/event"
import { serializeEvent } from "@/lib/event-utils"
import { applyLiveRegistrationCounts } from "@/lib/event-registration-counts"
import {
  applyEventUpdateProposal,
  serializeEventUpdateRequest,
} from "@/lib/event-update"
import { notifyEventParticipants } from "@/lib/event-notify"
import { createMemberNotification } from "@/lib/notification-utils"
import { isPastDate } from "@/lib/date-format"
import { isEventHistory } from "@/lib/event-history"

type RouteContext = { params: Promise<{ requestId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { requestId } = await context.params
    const body = await request.json()
    const status = body.status as "approved" | "rejected" | undefined
    if (status !== "approved" && status !== "rejected") {
      return NextResponse.json(
        { error: "Status must be approved or rejected" },
        { status: 400 }
      )
    }

    await connectDB()
    const updateRequest = await EventUpdateRequestModel.findOne({ requestId })
    if (!updateRequest) {
      return NextResponse.json({ error: "Event update not found" }, { status: 404 })
    }
    if (updateRequest.status !== "pending") {
      return NextResponse.json(
        { error: "This event update has already been reviewed" },
        { status: 409 }
      )
    }

    const event = await EventModel.findOne({ eventId: updateRequest.eventId })
    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 })
    }

    if (status === "rejected") {
      const reason = String(body.rejectionReason ?? "").trim()
      if (!reason) {
        return NextResponse.json(
          { error: "A rejection reason is required" },
          { status: 400 }
        )
      }
      updateRequest.status = "rejected"
      updateRequest.rejectionReason = reason
      updateRequest.reviewedAt = new Date()
      await updateRequest.save()

      after(() =>
        createMemberNotification({
          icPassport: updateRequest.hostIcPassport,
          type: "event_update",
          title: "Event changes rejected",
          message: `Your changes to "${event.title}" were rejected. ${reason}`,
          href: `/member/events/${event.eventId}`,
          referenceId: updateRequest.requestId,
        })
      )

      return NextResponse.json({
        success: true,
        pendingUpdate: serializeEventUpdateRequest(updateRequest),
        event: serializeEvent(event),
      })
    }

    if (event.status === "cancelled" || isEventHistory(event)) {
      return NextResponse.json(
        { error: "Cancelled or completed events cannot be updated" },
        { status: 400 }
      )
    }

    if (
      (updateRequest.proposedDate !== event.date &&
        isPastDate(updateRequest.proposedDate)) ||
      (updateRequest.proposedEndDate !== (event.endDate || event.date) &&
        isPastDate(updateRequest.proposedEndDate))
    ) {
      return NextResponse.json(
        { error: "Event hosting cannot use a date that has already passed" },
        { status: 400 }
      )
    }

    const [liveEvent] = await applyLiveRegistrationCounts([serializeEvent(event)])
    if (updateRequest.proposedCapacity < liveEvent.registered) {
      return NextResponse.json(
        {
          error:
            "Capacity cannot be lower than the current registration count",
        },
        { status: 400 }
      )
    }

    applyEventUpdateProposal(event, {
      title: updateRequest.proposedTitle,
      description: updateRequest.proposedDescription,
      type: updateRequest.proposedType,
      date: updateRequest.proposedDate,
      endDate: updateRequest.proposedEndDate,
      time: updateRequest.proposedTime,
      endTime: updateRequest.proposedEndTime,
      location: updateRequest.proposedLocation,
      capacity: updateRequest.proposedCapacity,
      recruitSpeakers: Boolean(updateRequest.proposedRecruitSpeakers),
      recruitVolunteers: Boolean(updateRequest.proposedRecruitVolunteers),
    })
    await event.save()

    updateRequest.status = "approved"
    updateRequest.reviewedAt = new Date()
    await updateRequest.save()

    const notifyMethod = body.notifyMethod as
      | "none"
      | "message"
      | "email"
      | "both"
      | undefined
    const notifyMessage =
      String(body.notifyMessage ?? "").trim() ||
      `${event.title} has been updated. Please review the latest event details.`

    after(async () => {
      await createMemberNotification({
        icPassport: updateRequest.hostIcPassport,
        type: "event_update",
        title: "Event changes approved",
        message: `Your changes to "${event.title}" were approved.`,
        href: `/member/events/${event.eventId}`,
        referenceId: updateRequest.requestId,
      })
      if (notifyMethod && notifyMethod !== "none") {
        await notifyEventParticipants({
          eventId: event.eventId,
          eventTitle: event.title,
          message: notifyMessage,
          method: notifyMethod,
        })
      }
    })

    return NextResponse.json({
      success: true,
      pendingUpdate: serializeEventUpdateRequest(updateRequest),
      event: serializeEvent(event),
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to review event update"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
