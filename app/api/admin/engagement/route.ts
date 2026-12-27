import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { buildMemberEngagementRecords } from "@/lib/member-engagement"

export async function GET(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const { searchParams } = new URL(request.url)
    const icPassport = searchParams.get("ic")?.trim() || undefined
    const records = await buildMemberEngagementRecords(icPassport)

    if (icPassport) {
      return NextResponse.json(records[0] ?? null)
    }

    return NextResponse.json({
      members: records,
      summary: {
        membersWithActivity: records.filter((record) => record.totalActivities > 0)
          .length,
        eventsOrganised: records.reduce(
          (sum, record) => sum + record.eventsOrganised,
          0
        ),
        eventsAttended: records.reduce(
          (sum, record) => sum + record.eventsAttended,
          0
        ),
        speakerCount: records.reduce((sum, record) => sum + record.speakerCount, 0),
        volunteerCount: records.reduce(
          (sum, record) => sum + record.volunteerCount,
          0
        ),
        forumPosts: records.reduce(
          (sum, record) => sum + record.forumThreads + record.forumReplies,
          0
        ),
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load engagement records"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
