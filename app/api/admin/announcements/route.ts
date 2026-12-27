import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { AnnouncementModel } from "@/lib/models/announcement"
import {
  expireElevatedAnnouncementPriorities,
  generateAnnouncementId,
  isElevatedAnnouncementPriority,
  serializeAnnouncement,
} from "@/lib/announcement-utils"
import { compareAnnouncementsForDisplay } from "@/lib/announcement-display"
import type { AnnouncementPriority, AnnouncementTarget } from "@/lib/types"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  emailAnnouncementToMembers,
  publishDueImportantAnnouncements,
} from "@/lib/announcement-email"
import { notifyMembersOfAnnouncement } from "@/lib/announcement-notifications"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    await publishDueImportantAnnouncements()
    await expireElevatedAnnouncementPriorities()

    const announcements = (await AnnouncementModel.find().lean())
      .map((doc) => serializeAnnouncement(doc))
      .sort(compareAnnouncementsForDisplay)

    return NextResponse.json({ announcements })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load announcements"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const {
      title,
      content,
      priority,
      category,
      target,
      pinned,
      scheduled,
      publishDate,
      author,
    } = body as {
      title?: string
      content?: string
      priority?: AnnouncementPriority
      category?: string
      target?: AnnouncementTarget
      pinned?: boolean
      scheduled?: boolean
      publishDate?: string
      author?: string
    }

    if (!title?.trim() || !content?.trim()) {
      return NextResponse.json(
        { error: "Title and content are required" },
        { status: 400 }
      )
    }

    if (scheduled && !publishDate) {
      return NextResponse.json(
        { error: "Publish date is required for scheduled announcements" },
        { status: 400 }
      )
    }

    await connectDB()

    const announcement = await AnnouncementModel.create({
      announcementId: generateAnnouncementId(),
      title: title.trim(),
      content: content.trim(),
      priority: priority ?? "normal",
      category: category?.trim() || "General",
      target: target ?? "all",
      pinned:
        Boolean(pinned) ||
        (!scheduled && isElevatedAnnouncementPriority(priority ?? "normal")),
      author: author?.trim() || "Admin",
      status: scheduled ? "scheduled" : "published",
      publishDate: scheduled ? publishDate : undefined,
      priorityUpdatedAt:
        !scheduled && isElevatedAnnouncementPriority(priority ?? "normal")
          ? new Date()
          : undefined,
    })

    after(() => emailAnnouncementToMembers(announcement))
    after(() => notifyMembersOfAnnouncement(announcement))

    return NextResponse.json(serializeAnnouncement(announcement), { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create announcement"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
