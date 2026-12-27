import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { getSession } from "@/lib/auth"
import { buildMemberEngagementRecords } from "@/lib/member-engagement"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()
    const records = await buildMemberEngagementRecords(session.icPassport)
    const record = records[0]
    if (!record) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    const participation = record.activities.filter((activity) =>
      ["organised", "attended", "speaker", "volunteer"].includes(activity.type)
    )

    return NextResponse.json({
      ...record,
      participation,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load engagement records"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
