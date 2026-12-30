import mongoose, { Schema, models } from "mongoose"
import type { EventType } from "@/lib/types"

export type EventApplicationType =
  | "registration"
  | "speaker"
  | "volunteer"
  | "new_event"

export type EventApplicationStatus = "pending" | "approved" | "rejected"

export interface EventApplicationDocument {
  applicationId: string
  eventId?: string
  eventTitle: string
  applicantIcPassport: string
  applicantName: string
  applicantEmail: string
  applicantPhone?: string
  type: EventApplicationType
  status: EventApplicationStatus
  details?: string
  rejectionReason?: string
  submittedAt: Date
  speakerTopic?: string
  speakerBio?: string
  speakerExperience?: string
  volunteerRole?: string
  volunteerAvailability?: string
  volunteerSkills?: string
  proposedTitle?: string
  proposedDescription?: string
  proposedType?: EventType
  proposedDate?: string
  proposedTime?: string
  proposedEndTime?: string
  proposedLocation?: string
  proposedCapacity?: number
  proposedRecruitSpeakers?: boolean
  proposedRecruitVolunteers?: boolean
}

const eventApplicationSchema = new Schema<EventApplicationDocument>(
  {
    applicationId: { type: String, required: true, unique: true },
    eventId: String,
    eventTitle: { type: String, required: true },
    applicantIcPassport: { type: String, required: true },
    applicantName: { type: String, required: true },
    applicantEmail: { type: String, required: true },
    type: {
      type: String,
      enum: ["registration", "speaker", "volunteer", "new_event"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    details: String,
    rejectionReason: String,
    applicantPhone: String,
    submittedAt: { type: Date, default: Date.now },
    speakerTopic: String,
    speakerBio: String,
    speakerExperience: String,
    volunteerRole: String,
    volunteerAvailability: String,
    volunteerSkills: String,
    proposedTitle: String,
    proposedDescription: String,
    proposedType: {
      type: String,
      enum: ["workshop", "seminar", "conference", "webinar", "social", "other"],
    },
    proposedDate: String,
    proposedTime: String,
    proposedEndTime: String,
    proposedLocation: String,
    proposedCapacity: Number,
    proposedRecruitSpeakers: Boolean,
    proposedRecruitVolunteers: Boolean,
  },
  { timestamps: true }
)

export const EventApplicationModel =
  models.EventApplication ??
  mongoose.model<EventApplicationDocument>(
    "EventApplication",
    eventApplicationSchema
  )
