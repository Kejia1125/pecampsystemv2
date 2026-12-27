import mongoose, { Schema, models } from "mongoose"

export interface EventRegistrationDocument {
  eventId: string
  icPassport: string
  memberName: string
  memberEmail: string
  status: "registered" | "cancelled"
  registeredAt: Date
}

const eventRegistrationSchema = new Schema<EventRegistrationDocument>(
  {
    eventId: { type: String, required: true },
    icPassport: { type: String, required: true },
    memberName: { type: String, required: true },
    memberEmail: { type: String, required: true },
    status: {
      type: String,
      enum: ["registered", "cancelled"],
      default: "registered",
    },
    registeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

eventRegistrationSchema.index({ eventId: 1, icPassport: 1 }, { unique: true })

export const EventRegistrationModel =
  models.EventRegistration ??
  mongoose.model<EventRegistrationDocument>(
    "EventRegistration",
    eventRegistrationSchema
  )
