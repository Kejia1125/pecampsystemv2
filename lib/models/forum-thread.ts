import mongoose, { Schema, models } from "mongoose"

export type ForumThreadStatus = "active" | "hidden" | "flagged"

export interface ForumThreadDocument {
  threadId: string
  categoryId: string
  categoryName: string
  title: string
  content: string
  authorIcPassport: string
  authorName: string
  likes: number
  likedBy: string[]
  views: number
  replyCount: number
  isPinned: boolean
  isLocked: boolean
  status: ForumThreadStatus
  createdAt?: Date
}

const forumThreadSchema = new Schema<ForumThreadDocument>(
  {
    threadId: { type: String, required: true, unique: true },
    categoryId: { type: String, required: true },
    categoryName: { type: String, required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    authorIcPassport: { type: String, required: true },
    authorName: { type: String, required: true },
    likes: { type: Number, default: 0, min: 0 },
    likedBy: { type: [String], default: [] },
    views: { type: Number, default: 0, min: 0 },
    replyCount: { type: Number, default: 0, min: 0 },
    isPinned: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["active", "hidden", "flagged"],
      default: "active",
    },
  },
  { timestamps: true }
)

export const ForumThreadModel =
  models.ForumThread ??
  mongoose.model<ForumThreadDocument>("ForumThread", forumThreadSchema)
