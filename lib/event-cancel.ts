import { EventModel } from "@/lib/models/event"
import { EventApplicationModel } from "@/lib/models/event-application"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { createMemberNotification } from "@/lib/notification-utils"
import { normalizeIcPassport } from "@/lib/auth"
import { rejectPendingEventUpdates } from "@/lib/event-update"

export async function cancelEventRecord(eventId: string) {
  const event = await EventModel.findOne({ eventId })
  if (!event) return null
  if (event.status === "cancelled") return event

  const [registrations, approvedRoles] = await Promise.all([
    EventRegistrationModel.find({ eventId, status: "registered" }).lean(),
    EventApplicationModel.find({
      eventId,
      type: { $in: ["speaker", "volunteer"] },
      status: "approved",
    }).lean(),
  ])

  await Promise.all([
    EventRegistrationModel.updateMany(
      { eventId, status: "registered" },
      { $set: { status: "cancelled" } }
    ),
    EventApplicationModel.updateMany(
      {
        eventId,
        type: { $in: ["speaker", "volunteer"] },
        status: "pending",
      },
      {
        $set: {
          status: "rejected",
          rejectionReason: "Event cancelled",
        },
      }
    ),
    rejectPendingEventUpdates(eventId, "Event cancelled"),
  ])

  event.status = "cancelled"
  event.registered = 0
  event.recruitSpeakers = false
  event.recruitVolunteers = false
  await event.save()

  const recipients = new Map<string, string>()
  for (const registration of registrations) {
    const ic = normalizeIcPassport(registration.icPassport)
    if (ic) recipients.set(ic, registration.icPassport)
  }
  for (const application of approvedRoles) {
    const ic = normalizeIcPassport(application.applicantIcPassport)
    if (ic) recipients.set(ic, application.applicantIcPassport)
  }

  await Promise.all(
    [...recipients.values()].map((icPassport) =>
      createMemberNotification({
        icPassport,
        type: "event_update",
        title: `Cancelled: ${event.title}`,
        message: `${event.title} has been cancelled.`,
        href: `/member/events/${event.eventId}`,
        referenceId: event.eventId,
      })
    )
  )

  return event
}
