import type { Event, EventStatus, EventType } from "@/lib/types"
import type { EventDocument } from "@/lib/models/event"
import type { EventApplicationDocument } from "@/lib/models/event-application"
import { formatIsoDate } from "@/lib/date-format"

export function generateEventId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `EVT-${date}-${random}`
}

export function generateEventApplicationId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `EAPP-${date}-${random}`
}

export function generateSpeakerId() {
  return `sp-${Math.random().toString(36).slice(2, 10)}`
}

export function serializeEvent(doc: EventDocument & { _id?: { toString(): string } }): Event {
  return {
    id: doc.eventId,
    title: doc.title,
    description: doc.description,
    date: doc.date,
    endDate: doc.endDate,
    time: doc.time,
    endTime: doc.endTime,
    location: doc.location,
    type: doc.type as EventType,
    status: doc.status as EventStatus,
    capacity: doc.capacity,
    registered: doc.registered,
    speakers: (doc.speakers ?? []).map((speaker) => ({
      id: speaker.speakerId,
      name: speaker.name,
      title: speaker.title,
      bio: speaker.bio,
      avatar: speaker.avatar,
      eventId: doc.eventId,
    })),
    volunteers: [],
    recruitSpeakers: doc.recruitSpeakers ?? false,
    recruitVolunteers: doc.recruitVolunteers ?? false,
    image: doc.image,
    hostName: doc.hostName?.trim() || "PECAMP",
    hostIcPassport: doc.hostIcPassport,
    coHosts: (doc.coHosts ?? []).filter(Boolean),
  }
}

export const eventTypeColors: Record<string, string> = {
  workshop: "bg-blue-500/15 text-blue-600 border-blue-500/20",
  seminar: "bg-purple-500/15 text-purple-600 border-purple-500/20",
  conference: "bg-amber-500/15 text-amber-600 border-amber-500/20",
  webinar: "bg-emerald-500/15 text-emerald-600 border-emerald-500/20",
  social: "bg-pink-500/15 text-pink-600 border-pink-500/20",
  other: "bg-slate-500/15 text-slate-600 border-slate-500/20",
  networking: "bg-pink-500/15 text-pink-600 border-pink-500/20",
  training: "bg-blue-500/15 text-blue-600 border-blue-500/20",
}

export function formatEventHostingLabel(event: {
  hostName?: string
  coHosts?: string[]
}) {
  const host = event.hostName?.trim() || "PECAMP"
  const coHosts = (event.coHosts ?? []).filter(Boolean)
  if (coHosts.length === 0) return `Hosted by ${host}`
  return `Hosted by ${host} · Co-host: ${coHosts.join(", ")}`
}

export function normalizeEventHostIc(value?: string | null) {
  return (value ?? "").replace(/[\s-]/g, "").trim()
}

export function isPecampHostedEvent(event: { hostName?: string }) {
  return (event.hostName?.trim() || "PECAMP").toUpperCase() === "PECAMP"
}

export function isEventHostedByMember(
  event: { hostIcPassport?: string; hostName?: string },
  member?: { icPassport?: string | null; fullName?: string | null } | null
) {
  if (!member) return false
  if (event.hostIcPassport && member.icPassport) {
    return (
      normalizeEventHostIc(event.hostIcPassport) ===
      normalizeEventHostIc(member.icPassport)
    )
  }
  return Boolean(
    !event.hostIcPassport &&
      event.hostName &&
      member.fullName &&
      event.hostName === member.fullName
  )
}

export function getEventApplicationTypeLabel(type: string) {
  switch (type) {
    case "new_event":
      return "Event Hosting Application"
    case "speaker":
      return "Speaker Application"
    case "volunteer":
      return "Volunteer Application"
    case "registration":
      return "Event Registration"
    default:
      return "Event Hosting Application"
  }
}

export function getEventApplicationTypeBadgeClass(type: string) {
  switch (type) {
    case "speaker":
      return "bg-purple-500/10 text-purple-600 border-purple-500/20"
    case "volunteer":
      return "bg-amber-500/10 text-amber-700 border-amber-500/20"
    case "new_event":
      return "bg-blue-500/10 text-blue-600 border-blue-500/20"
    default:
      return "bg-slate-500/10 text-slate-600 border-slate-500/20"
  }
}

export function getEventApplicationDescription(
  doc: EventApplicationDocument
): string | undefined {
  if (doc.type === "new_event" && doc.proposedDescription?.trim()) {
    return doc.proposedDescription.trim()
  }
  if (doc.type === "speaker") {
    if (doc.speakerTopic?.trim()) return doc.speakerTopic.trim()
    if (doc.speakerBio?.trim()) return doc.speakerBio.trim()
  }
  if (doc.type === "volunteer") {
    const parts = [
      doc.volunteerRole ? `Role: ${doc.volunteerRole}` : "",
      doc.volunteerSkills?.trim(),
    ].filter(Boolean)
    if (parts.length) return parts.join(" · ")
  }
  return doc.details?.trim() || undefined
}

type EventScheduleSource = {
  eventId?: string
  date?: string
  time?: string
  endTime?: string
  location?: string
}

export function formatEventClock(value?: string) {
  if (!value?.trim()) return ""
  const trimmed = value.trim()
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i)
  if (!match) return trimmed
  let hours = Number(match[1])
  const minutes = match[2]
  const meridiem = match[3]?.toUpperCase()
  if (meridiem === "PM" && hours < 12) hours += 12
  if (meridiem === "AM" && hours === 12) hours = 0
  const suffix = hours >= 12 ? "PM" : "AM"
  const hour12 = hours % 12 || 12
  return `${hour12}:${minutes} ${suffix}`
}

export function formatEventDate(
  value?: string,
  _options?: Intl.DateTimeFormatOptions
) {
  if (!value?.trim()) return "—"
  return formatIsoDate(value.includes("T") ? value : `${value}T00:00:00`)
}

export function formatEventTimeRange(start?: string, end?: string) {
  const startLabel = formatEventClock(start)
  const endLabel = formatEventClock(end)
  if (startLabel && endLabel && startLabel !== endLabel) {
    return `${startLabel} – ${endLabel}`
  }
  return startLabel || endLabel
}

export function toTimeInputValue(value?: string) {
  if (!value?.trim()) return ""
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i)
  if (!match) return value.trim()
  let hours = Number(match[1])
  const minutes = match[2]
  const meridiem = match[3]?.toUpperCase()
  if (meridiem === "PM" && hours < 12) hours += 12
  if (meridiem === "AM" && hours === 12) hours = 0
  return `${String(hours).padStart(2, "0")}:${minutes}`
}

export function resolveEventApplicationSchedule(
  doc: EventApplicationDocument,
  event?: EventScheduleSource | null
) {
  if (doc.type === "new_event") {
    return {
      eventDate: doc.proposedDate || event?.date || "",
      eventTime: formatEventTimeRange(
        doc.proposedTime || event?.time,
        doc.proposedEndTime || event?.endTime
      ),
      eventLocation: doc.proposedLocation || event?.location || "",
      eventType: doc.proposedType || "",
      eventCapacity: doc.proposedCapacity ?? null,
    }
  }

  return {
    eventDate: event?.date || "",
    eventTime: formatEventTimeRange(event?.time, event?.endTime),
    eventLocation: event?.location || "",
    eventType: "",
    eventCapacity: null as number | null,
  }
}

export function compareEventApplicationsByPending(
  a: { status: string; submittedAt: string | Date },
  b: { status: string; submittedAt: string | Date }
) {
  const aPending = a.status === "pending" ? 0 : 1
  const bPending = b.status === "pending" ? 0 : 1
  if (aPending !== bPending) return aPending - bPending
  return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
}

export function compareEventApplicationsByTime(
  a: { submittedAt: string | Date },
  b: { submittedAt: string | Date }
) {
  return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
}

export function compareEventsByDate(
  a: { date: string; time?: string },
  b: { date: string; time?: string },
  direction: "asc" | "desc" = "asc"
) {
  const dateCompare = a.date.localeCompare(b.date)
  if (dateCompare !== 0) {
    return direction === "asc" ? dateCompare : -dateCompare
  }
  const timeCompare = toTimeInputValue(a.time).localeCompare(toTimeInputValue(b.time))
  return direction === "asc" ? timeCompare : -timeCompare
}

export function serializeEventApplication(
  doc: EventApplicationDocument,
  event?: EventScheduleSource | null
) {
  const submittedAt =
    doc.submittedAt instanceof Date
      ? doc.submittedAt.toISOString()
      : String(doc.submittedAt)

  return {
    id: doc.applicationId,
    eventId: doc.eventId ?? "",
    eventTitle: doc.eventTitle,
    applicantName: doc.applicantName,
    applicantEmail: doc.applicantEmail,
    applicantPhone: doc.applicantPhone,
    type: doc.type,
    status: doc.status,
    submittedAt,
    details: doc.details,
    description: getEventApplicationDescription(doc),
    rejectionReason: doc.rejectionReason,
    proposedTitle: doc.proposedTitle,
    proposedDescription: doc.proposedDescription,
    proposedType: doc.proposedType,
    proposedDate: doc.proposedDate,
    proposedTime: doc.proposedTime,
    proposedEndTime: doc.proposedEndTime,
    proposedLocation: doc.proposedLocation,
    proposedCapacity: doc.proposedCapacity ?? null,
    proposedRecruitSpeakers: Boolean(doc.proposedRecruitSpeakers),
    proposedRecruitVolunteers: Boolean(doc.proposedRecruitVolunteers),
    speakerTopic: doc.speakerTopic,
    speakerBio: doc.speakerBio,
    speakerExperience: doc.speakerExperience,
    volunteerRole: doc.volunteerRole,
    volunteerAvailability: doc.volunteerAvailability,
    volunteerSkills: doc.volunteerSkills,
    ...resolveEventApplicationSchedule(doc, event),
  }
}

export function withApplicantContact<T extends { applicantEmail?: string; applicantPhone?: string }>(
  application: T,
  profile?: { email?: string; phone?: string } | null
) {
  return {
    ...application,
    applicantEmail: application.applicantEmail || profile?.email || "",
    applicantPhone: application.applicantPhone || profile?.phone || "",
  }
}

export function serializeMemberEventApplication(
  doc: EventApplicationDocument,
  event?: EventScheduleSource | null
) {
  const submittedAt =
    doc.submittedAt instanceof Date
      ? doc.submittedAt.toISOString()
      : String(doc.submittedAt)

  return {
    id: doc.applicationId,
    eventId: doc.eventId || event?.eventId,
    eventTitle: doc.eventTitle,
    applicantPhone: doc.applicantPhone,
    type: doc.type,
    status: doc.status,
    submittedAt,
    details:
      doc.type === "speaker"
        ? doc.speakerTopic || doc.details
        : doc.type === "volunteer"
          ? doc.volunteerRole || doc.details
          : doc.details,
    rejectionReason: doc.rejectionReason,
    speakerTopic: doc.speakerTopic,
    speakerBio: doc.speakerBio,
    speakerExperience: doc.speakerExperience,
    volunteerRole: doc.volunteerRole,
    volunteerAvailability: doc.volunteerAvailability,
    volunteerSkills: doc.volunteerSkills,
    proposedTitle: doc.proposedTitle,
    proposedDescription: doc.proposedDescription,
    proposedType: doc.proposedType,
    proposedDate: doc.proposedDate,
    proposedTime: doc.proposedTime,
    proposedEndTime: doc.proposedEndTime,
    proposedLocation: doc.proposedLocation,
    proposedCapacity: doc.proposedCapacity ?? null,
    proposedRecruitSpeakers: Boolean(doc.proposedRecruitSpeakers),
    proposedRecruitVolunteers: Boolean(doc.proposedRecruitVolunteers),
    ...resolveEventApplicationSchedule(doc, event),
  }
}