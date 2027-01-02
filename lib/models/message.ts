import mongoose, { Schema, models } from "mongoose"

export type MessageRole = "member" | "admin"

export interface MessageDocument {
  messageId: string
  fromRole: MessageRole
  fromId: string
  fromName: string
  toRole: MessageRole
  toId: string
  toName: string
  subject: string
  content: string
  read: boolean
  starred: boolean
  createdAt?: Date
}

const messageSchema = new Schema<MessageDocument>(
  {
    messageId: { type: String, required: true, unique: true },
    fromRole: { type: String, enum: ["member", "admin"], required: true },
    fromId: { type: String, required: true, index: true },
    fromName: { type: String, required: true },
    toRole: { type: String, enum: ["member", "admin"], required: true },
    toId: { type: String, required: true, index: true },
    toName: { type: String, required: true },
    subject: { type: String, required: true },
    content: { type: String, required: true },
    read: { type: Boolean, default: false },
    starred: { type: Boolean, default: false },
  },
  { timestamps: true }
)

export const MessageModel =
  models.Message ?? mongoose.model<MessageDocument>("Message", messageSchema)
