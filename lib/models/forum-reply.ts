import mongoose, { Schema, models } from "mongoose"

export interface ForumReplyDocument {
  replyId: string
  threadId: string
  content: string
  authorIcPassport: string
  authorName: string
  likes: number
  likedBy: string[]
  parentReplyId?: string
  createdAt?: Date
}

const forumReplySchema = new Schema<ForumReplyDocument>(
  {
    replyId: { type: String, required: true, unique: true },
    threadId: { type: String, required: true },
    content: { type: String, required: true },
    authorIcPassport: { type: String, required: true },
    authorName: { type: String, required: true },
    likes: { type: Number, default: 0, min: 0 },
    likedBy: { type: [String], default: [] },
    parentReplyId: { type: String },
  },
  { timestamps: true }
)

export const ForumReplyModel =
  models.ForumReply ??
  mongoose.model<ForumReplyDocument>("ForumReply", forumReplySchema)
