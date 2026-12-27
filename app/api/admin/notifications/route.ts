import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import { serializeAdminNotification } from "@/lib/notification-utils"
import { denyUnlessAdmin } from "@/lib/admin-auth"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const notifications = await AdminNotificationModel.find()
      .sort({ createdAt: -1 })
      .limit(30)
      .lean()

    const serialized = notifications.map((doc) => serializeAdminNotification(doc))
    const unreadCount = serialized.filter((n) => !n.read).length

    return NextResponse.json({ notifications: serialized, unreadCount })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load notifications"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const { notificationId, markAllRead } = body as {
      notificationId?: string
      markAllRead?: boolean
    }

    await connectDB()

    if (markAllRead) {
      await AdminNotificationModel.updateMany({ read: false }, { read: true })
      return NextResponse.json({ success: true })
    }

    if (!notificationId) {
      return NextResponse.json({ error: "notificationId is required" }, { status: 400 })
    }

    await AdminNotificationModel.findByIdAndUpdate(notificationId, { read: true })

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update notification"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
