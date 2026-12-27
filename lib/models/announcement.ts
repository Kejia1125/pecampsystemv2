import mongoose, { Schema, models } from "mongoose"
import type { AnnouncementPriority, AnnouncementTarget } from "@/lib/types"

export type AnnouncementStatus = "draft" | "published" | "scheduled"

export interface AnnouncementDocument {
  announcementId: string
  title: string
  content: string
  priority: AnnouncementPriority
  author: string
  pinned: boolean
  category: string
  target: AnnouncementTarget
  status: AnnouncementStatus
  publishDate?: string
  importantEmailSentAt?: Date
  priorityUpdatedAt?: Date
  createdAt?: Date
  updatedAt?: Date
}

const announcementSchema = new Schema<AnnouncementDocument>(
  {
    announcementId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    priority: {
      type: String,
      enum: ["normal", "important", "urgent"],
      default: "normal",
    },
    author: { type: String, default: "Admin" },
    pinned: { type: Boolean, default: false },
    category: { type: String, default: "General" },
    target: {
      type: String,
      enum: ["all", "active", "pending", "volunteers", "speakers"],
      default: "all",
    },
    status: {
      type: String,
      enum: ["draft", "published", "scheduled"],
      default: "published",
    },
    publishDate: String,
    importantEmailSentAt: Date,
    priorityUpdatedAt: Date,
  },
  { timestamps: true }
)

export const AnnouncementModel =
  models.Announcement ??
  mongoose.model<AnnouncementDocument>("Announcement", announcementSchema)
