import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { EventApplicationModel } from "@/lib/models/event-application"
import { EventModel } from "@/lib/models/event"
import { generateEventId, generateSpeakerId, serializeEventApplication } from "@/lib/event-utils"
import { createMemberNotification } from "@/lib/notification-utils"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { sendEventApplicationRejectionEmail, trySendEmail } from "@/lib/email"
import { isPastDate } from "@/lib/date-format"

type RouteContext = { params: Promise<{ applicationId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { applicationId } = await context.params
    const body = await request.json()
    const { status, rejectionReason } = body as {
      status?: string
      rejectionReason?: string
    }

    if (status !== "approved" && status !== "rejected") {
      return NextResponse.json({ error: "Status must be approved or rejected" }, { status: 400 })
    }

    if (status === "rejected" && !rejectionReason?.trim()) {
      return NextResponse.json(
        { error: "A rejection reason is required" },
        { status: 400 }
      )
    }

    await connectDB()

    const application = await EventApplicationModel.findOne({ applicationId })
    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    if (application.status !== "pending") {
      return NextResponse.json(
        { error: "Application has already been reviewed" },
        { status: 400 }
      )
    }

    if (
      (application.type === "speaker" || application.type === "volunteer") &&
      !application.eventId
    ) {
      return NextResponse.json(
        { error: "This application is not linked to an event" },
        { status: 400 }
      )
    }

    application.status = status
    if (status === "rejected") {
      application.rejectionReason = rejectionReason!.trim()
    } else {
      application.rejectionReason = undefined
    }

    let createdEvent = null
    if (status === "approved" && application.type === "new_event") {
      const existingEvent = application.eventId
        ? await EventModel.findOne({ eventId: application.eventId })
        : await EventModel.findOne({ sourceApplicationId: application.applicationId })

      if (existingEvent) {
        application.eventId = existingEvent.eventId
        createdEvent = existingEvent
      } else {
        if (isPastDate(application.proposedDate)) {
          return NextResponse.json(
            { error: "Event hosting cannot use a date that has already passed" },
            { status: 400 }
          )
        }
        const eventId = generateEventId()
        createdEvent = await EventModel.create({
          eventId,
          title: application.proposedTitle ?? application.eventTitle,
          description: application.proposedDescription ?? application.details ?? "",
          date: application.proposedDate ?? new Date().toISOString().slice(0, 10),
          endDate: application.proposedDate ?? new Date().toISOString().slice(0, 10),
          time: application.proposedTime ?? "09:00 AM",
          endTime: application.proposedEndTime ?? "17:00",
          location: application.proposedLocation ?? "TBD",
          type: application.proposedType ?? "workshop",
          status: "upcoming",
          capacity: application.proposedCapacity ?? 100,
          registered: 0,
          speakers: [],
          recruitSpeakers: Boolean(application.proposedRecruitSpeakers),
          recruitVolunteers: Boolean(application.proposedRecruitVolunteers),
          hostName: application.applicantName,
          hostIcPassport: application.applicantIcPassport,
          coHosts: ["PECAMP"],
          sourceApplicationId: application.applicationId,
        })
        application.eventId = eventId
      }
    }

    let addedSpeakerId: string | null = null
    if (
      status === "approved" &&
      (application.type === "speaker" || application.type === "volunteer")
    ) {
      const event = await EventModel.findOne({ eventId: application.eventId })
      if (!event) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 })
      }

      if (application.type === "speaker") {
        const speakerTitle = application.speakerTopic ?? "Speaker"
        const alreadyListed = event.speakers.some(
          (speaker) =>
            speaker.name === application.applicantName &&
            speaker.title === speakerTitle
        )
        if (!alreadyListed) {
          addedSpeakerId = generateSpeakerId()
          event.speakers.push({
            speakerId: addedSpeakerId,
            name: application.applicantName,
            title: speakerTitle,
            bio: application.speakerBio ?? application.speakerExperience ?? "",
          })
          await event.save()
        }
      }
    }

    try {
      await application.save()
    } catch (error) {
      if (addedSpeakerId && application.eventId) {
        const event = await EventModel.findOne({ eventId: application.eventId })
        if (event) {
          event.speakers = event.speakers.filter(
            (speaker) => speaker.speakerId !== addedSpeakerId
          )
          await event.save()
        }
      }
      throw error
    }

    const statusLabel = status === "approved" ? "approved" : "rejected"
    const typeLabel =
      application.type === "new_event"
        ? "event hosting application"
        : application.type === "speaker"
        ? "speaker application"
        : "volunteer application"

    const eventTitle = application.eventTitle ?? "an event"
    const reason = application.rejectionReason?.trim()

    await createMemberNotification({
      icPassport: application.applicantIcPassport,
      type: "event_application_update",
      title: `${typeLabel.charAt(0).toUpperCase()}${typeLabel.slice(1)} ${statusLabel}`,
      message:
        status === "rejected" && reason
          ? `Your ${typeLabel} for "${eventTitle}" has been rejected. Reason: ${reason}`
          : application.type === "new_event" && status === "approved"
          ? `Your ${typeLabel} for "${eventTitle}" has been approved. PECAMP is listed as co-host of the event.`
          : `Your ${typeLabel} for "${eventTitle}" has been ${statusLabel}.`,
      href: "/member/events",
      referenceId: application.applicationId,
    })

    if (status === "rejected" && reason && application.applicantEmail) {
      await trySendEmail(
        () =>
          sendEventApplicationRejectionEmail({
            to: application.applicantEmail,
            fullName: application.applicantName,
            applicationType: typeLabel,
            eventTitle,
            reason,
          }),
        `event application rejection email for ${application.applicantEmail}`
      )
    }

    return NextResponse.json(serializeEventApplication(application))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update application"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
