import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MemberNotificationModel } from "@/lib/models/member-notification"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { serializeMemberNotification } from "@/lib/notification-utils"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { syncAnnouncementNotificationsForMember } from "@/lib/announcement-notifications"
import { publishDueImportantAnnouncements } from "@/lib/announcement-email"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()
    await publishDueImportantAnnouncements()

    const ic = normalizeIcPassport(session.icPassport)
    const member = await MembershipApplicationModel.findOne({
      $or: [{ icPassport: session.icPassport }, { icPassport: ic }],
    }).lean()

    if (member) {
      await syncAnnouncementNotificationsForMember(member)
    }

    const notifications = await MemberNotificationModel.find({
      icPassport: { $in: [session.icPassport, ic] },
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()

    const serialized = notifications.map((doc) => serializeMemberNotification(doc))
    const unreadCount = serialized.filter((n) => !n.read).length

    return NextResponse.json({ notifications: serialized, unreadCount })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load notifications"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { notificationId, markAllRead } = body as {
      notificationId?: string
      markAllRead?: boolean
    }

    await connectDB()

    const ic = normalizeIcPassport(session.icPassport)
    const icFilter = { icPassport: { $in: [session.icPassport, ic] } }

    if (markAllRead) {
      await MemberNotificationModel.updateMany(
        { ...icFilter, read: false },
        { read: true }
      )
      return NextResponse.json({ success: true })
    }

    if (!notificationId) {
      return NextResponse.json({ error: "notificationId is required" }, { status: 400 })
    }

    await MemberNotificationModel.findOneAndUpdate(
      { notificationId, ...icFilter },
      { read: true }
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update notification"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
