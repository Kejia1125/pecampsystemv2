import mongoose, { Schema, models } from "mongoose"

export interface EmailOutboxDocument {
  to: string
  subject: string
  body: string
  inviteUrl?: string
  createdAt: Date
}

const emailOutboxSchema = new Schema<EmailOutboxDocument>(
  {
    to: { type: String, required: true },
    subject: { type: String, required: true },
    body: { type: String, required: true },
    inviteUrl: String,
  },
  { timestamps: true }
)

export const EmailOutboxModel =
  models.EmailOutbox ??
  mongoose.model<EmailOutboxDocument>("EmailOutbox", emailOutboxSchema)
