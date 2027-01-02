import type { EventType } from "@/lib/types"
import type { EventDocument } from "@/lib/models/event"
import type { EventUpdateRequestDocument } from "@/lib/models/event-update-request"
import { EventUpdateRequestModel } from "@/lib/models/event-update-request"

export type EventUpdateProposal = {
  title: string
  description: string
  type: EventType
  date: string
  endDate: string
  time: string
  endTime: string
  location: string
  capacity: number
  recruitSpeakers: boolean
  recruitVolunteers: boolean
}

export function generateEventUpdateRequestId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `EUPD-${date}-${random}`
}

export function serializeEventUpdateRequest(
  doc: EventUpdateRequestDocument
) {
  const submittedAt =
    doc.submittedAt instanceof Date
      ? doc.submittedAt.toISOString()
      : String(doc.submittedAt)
  const reviewedAt = doc.reviewedAt
    ? doc.reviewedAt instanceof Date
      ? doc.reviewedAt.toISOString()
      : String(doc.reviewedAt)
    : null

  return {
    id: doc.requestId,
    eventId: doc.eventId,
    hostName: doc.hostName,
    status: doc.status,
    rejectionReason: doc.rejectionReason ?? null,
    title: doc.proposedTitle,
    description: doc.proposedDescription,
    type: doc.proposedType,
    date: doc.proposedDate,
    endDate: doc.proposedEndDate,
    time: doc.proposedTime,
    endTime: doc.proposedEndTime,
    location: doc.proposedLocation,
    capacity: doc.proposedCapacity,
    recruitSpeakers: Boolean(doc.proposedRecruitSpeakers),
    recruitVolunteers: Boolean(doc.proposedRecruitVolunteers),
    submittedAt,
    reviewedAt,
  }
}

export function eventUpdateHasChanges(
  event: EventDocument,
  proposal: EventUpdateProposal
) {
  return (
    event.title !== proposal.title ||
    event.description !== proposal.description ||
    event.type !== proposal.type ||
    event.date !== proposal.date ||
    (event.endDate || event.date) !== proposal.endDate ||
    event.time !== proposal.time ||
    (event.endTime || "") !== proposal.endTime ||
    event.location !== proposal.location ||
    event.capacity !== proposal.capacity ||
    Boolean(event.recruitSpeakers) !== proposal.recruitSpeakers ||
    Boolean(event.recruitVolunteers) !== proposal.recruitVolunteers
  )
}

export function applyEventUpdateProposal(
  event: EventDocument,
  proposal: EventUpdateProposal
) {
  event.title = proposal.title
  event.description = proposal.description
  event.type = proposal.type
  event.date = proposal.date
  event.endDate = proposal.endDate
  event.time = proposal.time
  event.endTime = proposal.endTime
  event.location = proposal.location
  event.capacity = proposal.capacity
  event.recruitSpeakers = proposal.recruitSpeakers
  event.recruitVolunteers = proposal.recruitVolunteers
}

export async function rejectPendingEventUpdates(
  eventId: string,
  reason: string
) {
  await EventUpdateRequestModel.updateMany(
    { eventId, status: "pending" },
    {
      $set: {
        status: "rejected",
        rejectionReason: reason,
        reviewedAt: new Date(),
      },
    }
  )
}

export async function getPendingEventUpdate(eventId: string) {
  return EventUpdateRequestModel.findOne({ eventId, status: "pending" }).lean()
}
