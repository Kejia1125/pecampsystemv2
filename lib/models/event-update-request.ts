import mongoose, { Schema, models } from "mongoose"
import type { EventType } from "@/lib/types"

export type EventUpdateRequestStatus = "pending" | "approved" | "rejected"

export interface EventUpdateRequestDocument {
  requestId: string
  eventId: string
  hostIcPassport: string
  hostName: string
  status: EventUpdateRequestStatus
  rejectionReason?: string
  proposedTitle: string
  proposedDescription: string
  proposedType: EventType
  proposedDate: string
  proposedEndDate: string
  proposedTime: string
  proposedEndTime: string
  proposedLocation: string
  proposedCapacity: number
  proposedRecruitSpeakers: boolean
  proposedRecruitVolunteers: boolean
  submittedAt: Date
  reviewedAt?: Date
}

const eventUpdateRequestSchema = new Schema<EventUpdateRequestDocument>(
  {
    requestId: { type: String, required: true, unique: true },
    eventId: { type: String, required: true, index: true },
    hostIcPassport: { type: String, required: true },
    hostName: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    rejectionReason: String,
    proposedTitle: { type: String, required: true },
    proposedDescription: { type: String, required: true },
    proposedType: {
      type: String,
      enum: ["workshop", "seminar", "conference", "webinar", "social", "other"],
      required: true,
    },
    proposedDate: { type: String, required: true },
    proposedEndDate: { type: String, required: true },
    proposedTime: { type: String, required: true },
    proposedEndTime: { type: String, required: true },
    proposedLocation: { type: String, required: true },
    proposedCapacity: { type: Number, required: true, min: 1 },
    proposedRecruitSpeakers: { type: Boolean, default: false },
    proposedRecruitVolunteers: { type: Boolean, default: false },
    submittedAt: { type: Date, default: Date.now },
    reviewedAt: Date,
  },
  { timestamps: true }
)

export const EventUpdateRequestModel =
  models.EventUpdateRequest ??
  mongoose.model<EventUpdateRequestDocument>(
    "EventUpdateRequest",
    eventUpdateRequestSchema
  )
