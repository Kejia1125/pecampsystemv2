import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MemberModel } from "@/lib/models/member"

export async function GET() {
  try {
    await connectDB()
    const members = await MemberModel.find().sort({ createdAt: -1 }).lean()

    return NextResponse.json(
      members.map((member) => ({
        ...member,
        id: member._id.toString(),
        _id: undefined,
      }))
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch members"

    return NextResponse.json({ error: message }, { status: 500 })
  }
}
