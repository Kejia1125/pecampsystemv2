import mongoose, { Schema, models } from "mongoose"
import type { EventStatus, EventType } from "@/lib/types"

export interface EventSpeakerDocument {
  speakerId: string
  name: string
  title: string
  bio: string
  avatar?: string
}

export interface EventDocument {
  eventId: string
  title: string
  description: string
  date: string
  endDate: string
  time: string
  endTime?: string
  location: string
  type: EventType
  status: EventStatus
  capacity: number
  registered: number
  speakers: EventSpeakerDocument[]
  recruitSpeakers: boolean
  recruitVolunteers: boolean
  image?: string
  hostName?: string
  hostIcPassport?: string
  coHosts?: string[]
  sourceApplicationId?: string
}

const eventSpeakerSchema = new Schema<EventSpeakerDocument>(
  {
    speakerId: { type: String, required: true },
    name: { type: String, required: true },
    title: { type: String, required: true },
    bio: { type: String, default: "" },
    avatar: String,
  },
  { _id: false }
)

const eventSchema = new Schema<EventDocument>(
  {
    eventId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    date: { type: String, required: true },
    endDate: { type: String, required: true },
    time: { type: String, required: true },
    endTime: { type: String },
    location: { type: String, required: true },
    type: {
      type: String,
      enum: ["workshop", "seminar", "conference", "webinar", "social", "other"],
      required: true,
    },
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "completed", "cancelled"],
      default: "upcoming",
    },
    capacity: { type: Number, required: true, min: 1 },
    registered: { type: Number, default: 0, min: 0 },
    speakers: { type: [eventSpeakerSchema], default: [] },
    recruitSpeakers: { type: Boolean, default: false },
    recruitVolunteers: { type: Boolean, default: false },
    image: String,
    hostName: String,
    hostIcPassport: String,
    coHosts: { type: [String], default: [] },
    sourceApplicationId: String,
  },
  { timestamps: true }
)

export const EventModel =
  models.Event ?? mongoose.model<EventDocument>("Event", eventSchema)
