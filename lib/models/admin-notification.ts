import mongoose, { Schema, models } from "mongoose"

export type AdminNotificationType =
  | "new_application"
  | "renewal_request"
  | "event_application"
  | "event_registration"
  | "organisation_review"
  | "new_message"
  | "forum_post"
  | "forum_reply"

export interface AdminNotificationDocument {
  type: AdminNotificationType
  applicationId: string
  memberName: string
  message: string
  read: boolean
}

const MODEL_NAME = "AdminNotification"

const adminNotificationSchema = new Schema<AdminNotificationDocument>(
  {
    type: {
      type: String,
      enum: [
        "new_application",
        "renewal_request",
        "event_application",
        "organisation_review",
        "new_message",
        "forum_post",
      ],
      required: true,
    },
    applicationId: { type: String, required: true },
    memberName: { type: String, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
)

// Next.js hot reload can keep a stale model missing newer enum values.
if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const AdminNotificationModel = mongoose.model<AdminNotificationDocument>(
  MODEL_NAME,
  adminNotificationSchema
)
