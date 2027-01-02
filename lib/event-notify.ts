import { EventRegistrationModel } from "@/lib/models/event-registration"
import { createMemberNotification } from "@/lib/notification-utils"
import { sendEmail, trySendEmail } from "@/lib/email"

export async function notifyEventParticipants(params: {
  eventId: string
  eventTitle: string
  message: string
  method: "message" | "email" | "both"
}) {
  const registrations = await EventRegistrationModel.find({
    eventId: params.eventId,
    status: "registered",
  }).lean()

  await Promise.all(
    registrations.map(async (registration) => {
      if (params.method === "message" || params.method === "both") {
        await createMemberNotification({
          icPassport: registration.icPassport,
          type: "event_update",
          title: `Update: ${params.eventTitle}`,
          message: params.message,
          href: `/member/events/${params.eventId}`,
          referenceId: params.eventId,
        })
      }

      if (
        (params.method === "email" || params.method === "both") &&
        registration.memberEmail
      ) {
        await trySendEmail(
          () =>
            sendEmail({
              to: registration.memberEmail,
              subject: `PECAMP event update: ${params.eventTitle}`,
              body: params.message,
            }),
          `event update email for ${registration.memberEmail}`
        )
      }
    })
  )
}
