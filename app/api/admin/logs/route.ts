import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { SystemLogModel } from "@/lib/models/system-log"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const logs = await SystemLogModel.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()

    return NextResponse.json({
      activity: logs
        .filter((log) => log.category !== "error")
        .map((log) => ({
          id: log._id.toString(),
          level: log.level,
          category: log.category,
          action: log.action,
          message: log.message,
          actorName: log.actorName,
          actorRole: log.actorRole,
          path: log.path,
          method: log.method,
          statusCode: log.statusCode,
          createdAt: log.createdAt,
        })),
      errors: logs
        .filter((log) => log.category === "error" || log.level === "error")
        .map((log) => ({
          id: log._id.toString(),
          level: log.level,
          category: log.category,
          action: log.action,
          message: log.message,
          actorName: log.actorName,
          actorRole: log.actorRole,
          path: log.path,
          method: log.method,
          statusCode: log.statusCode,
          details: log.details,
          createdAt: log.createdAt,
        })),
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load system logs"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
