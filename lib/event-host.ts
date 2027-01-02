import { EventModel } from "@/lib/models/event"
import { EventApplicationModel } from "@/lib/models/event-application"

let hostBackfillReady = false

export async function ensureEventHostFields() {
  if (hostBackfillReady) return
  hostBackfillReady = true

  const events = await EventModel.find({
    sourceApplicationId: { $exists: true, $nin: [null, ""] },
    $or: [
      { hostName: { $exists: false } },
      { hostName: "" },
      { hostIcPassport: { $exists: false } },
      { hostIcPassport: "" },
    ],
  }).lean()

  if (events.length === 0) return

  const applicationIds = events
    .map((event) => event.sourceApplicationId)
    .filter((id): id is string => Boolean(id))
  const applications = await EventApplicationModel.find({
    applicationId: { $in: applicationIds },
  }).lean()
  const applicationById = new Map(
    applications.map((application) => [application.applicationId, application])
  )

  await Promise.all(
    events.map((event) => {
      const application = event.sourceApplicationId
        ? applicationById.get(event.sourceApplicationId)
        : undefined
      if (!application) return Promise.resolve()
      return EventModel.updateOne(
        { eventId: event.eventId },
        {
          $set: {
            hostName: application.applicantName,
            hostIcPassport: application.applicantIcPassport,
            coHosts: event.coHosts?.length ? event.coHosts : ["PECAMP"],
          },
        }
      )
    })
  )
}
