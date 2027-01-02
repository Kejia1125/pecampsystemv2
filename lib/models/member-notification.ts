import mongoose, { Schema, models } from "mongoose"

export type MemberNotificationType =
  | "payment_verified"
  | "payment_rejected"
  | "membership_approved"
  | "membership_rejected"
  | "renewal_submitted"
  | "renewal_verified"
  | "renewal_rejected"
  | "event_application_update"
  | "new_message"
  | "certificate_issued"
  | "announcement"
  | "event_update"
  | "general"

export interface MemberNotificationDocument {
  notificationId: string
  icPassport: string
  type: MemberNotificationType
  title: string
  message: string
  href?: string
  referenceId?: string
  read: boolean
}

const memberNotificationSchema = new Schema<MemberNotificationDocument>(
  {
    notificationId: { type: String, required: true, unique: true },
    icPassport: { type: String, required: true, index: true },
    type: {
      type: String,
      enum: [
        "payment_verified",
        "payment_rejected",
        "membership_approved",
        "membership_rejected",
        "renewal_submitted",
        "renewal_verified",
        "renewal_rejected",
        "event_application_update",
        "new_message",
        "certificate_issued",
        "announcement",
        "event_update",
        "general",
      ],
      required: true,
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    href: String,
    referenceId: String,
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
)

const MODEL_NAME = "MemberNotification"

if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const MemberNotificationModel = mongoose.model<MemberNotificationDocument>(
  MODEL_NAME,
  memberNotificationSchema
)
