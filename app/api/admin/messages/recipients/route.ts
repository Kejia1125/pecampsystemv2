import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { denyUnlessAdmin } from "@/lib/admin-auth"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const members = await MembershipApplicationModel.find({
      approvalStatus: "approved",
    })
      .select(
        "icPassport fullName email approvalStatus applicationId certificateNumber company"
      )
      .lean()

    const recipients = members
      .map((member) => ({
        id: member.icPassport,
        name: member.fullName,
        email: member.email,
        icPassport: member.icPassport,
        applicationId: member.applicationId,
        certificateNumber: member.certificateNumber ?? null,
        institution: member.company ?? "",
        approvalStatus: member.approvalStatus,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))

    return NextResponse.json({ recipients })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load recipients"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
