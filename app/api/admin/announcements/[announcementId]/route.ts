import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { AnnouncementModel } from "@/lib/models/announcement"
import {
  isElevatedAnnouncementPriority,
  serializeAnnouncement,
} from "@/lib/announcement-utils"
import type { AnnouncementPriority, AnnouncementTarget } from "@/lib/types"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { emailAnnouncementToMembers } from "@/lib/announcement-email"
import {
  deleteAnnouncementNotifications,
  notifyMembersOfAnnouncement,
} from "@/lib/announcement-notifications"
import { isWithinEditWindow } from "@/lib/edit-window"

type RouteContext = { params: Promise<{ announcementId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { announcementId } = await context.params
    const body = await request.json()

    await connectDB()

    const announcement = await AnnouncementModel.findOne({ announcementId })
    if (!announcement) {
      return NextResponse.json({ error: "Announcement not found" }, { status: 404 })
    }

    const previousStatus = announcement.status
    const previousPriority = announcement.priority

    const {
      title,
      content,
      priority,
      category,
      target,
      pinned,
      status,
      publishDate,
    } = body as {
      title?: string
      content?: string
      priority?: AnnouncementPriority
      category?: string
      target?: AnnouncementTarget
      pinned?: boolean
      status?: "draft" | "published" | "scheduled"
      publishDate?: string
    }

    const contentEditRequested =
      title !== undefined ||
      content !== undefined ||
      priority !== undefined ||
      category !== undefined ||
      target !== undefined ||
      status !== undefined ||
      publishDate !== undefined

    if (contentEditRequested && !isWithinEditWindow(announcement.createdAt)) {
      return NextResponse.json(
        { error: "Announcements can only be edited within 2 minutes" },
        { status: 403 }
      )
    }

    if (title !== undefined) announcement.title = title.trim()
    if (content !== undefined) announcement.content = content.trim()
    if (priority !== undefined) {
      announcement.priority = priority
      if (
        isElevatedAnnouncementPriority(priority) &&
        previousPriority !== priority
      ) {
        announcement.priorityUpdatedAt = new Date()
        announcement.pinned = true
      }
    }
    if (category !== undefined) announcement.category = category.trim()
    if (target !== undefined) announcement.target = target
    if (typeof pinned === "boolean") announcement.pinned = pinned
    if (status !== undefined) announcement.status = status
    if (publishDate !== undefined) announcement.publishDate = publishDate || undefined

    if (
      announcement.status === "published" &&
      previousStatus !== "published" &&
      isElevatedAnnouncementPriority(announcement.priority)
    ) {
      announcement.priorityUpdatedAt = new Date()
      announcement.pinned = true
    }

    await announcement.save()

    if (announcement.status === "published" && previousStatus !== "published") {
      after(() => emailAnnouncementToMembers(announcement))
      after(() => notifyMembersOfAnnouncement(announcement))
    }

    return NextResponse.json(serializeAnnouncement(announcement))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update announcement"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { announcementId } = await context.params
    await connectDB()

    const result = await AnnouncementModel.deleteOne({ announcementId })
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: "Announcement not found" }, { status: 404 })
    }

    await deleteAnnouncementNotifications(announcementId)

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete announcement"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
