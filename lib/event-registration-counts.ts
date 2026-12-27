import { EventRegistrationModel } from "@/lib/models/event-registration"
import type { Event } from "@/lib/types"

export async function applyLiveRegistrationCounts(events: Event[]) {
  if (events.length === 0) return events

  const registrations = await EventRegistrationModel.find({
    eventId: { $in: events.map((event) => event.id) },
    status: "registered",
  })
    .select("eventId")
    .lean()

  const counts = new Map<string, number>()
  for (const registration of registrations) {
    counts.set(
      registration.eventId,
      (counts.get(registration.eventId) ?? 0) + 1
    )
  }

  return events.map((event) => ({
    ...event,
    registered: counts.get(event.id) ?? 0,
  }))
}
