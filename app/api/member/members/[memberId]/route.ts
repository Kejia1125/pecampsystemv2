import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { hasFullMemberAccess } from "@/lib/member-access"
import { getMembershipLabel } from "@/lib/membership-config"

type RouteContext = { params: Promise<{ memberId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { memberId } = await context.params
    const decoded = decodeURIComponent(memberId)
    await connectDB()

    const member = await MembershipApplicationModel.findOne({
      $or: [
        { icPassport: decoded },
        { icPassport: normalizeIcPassport(decoded) },
        { memberId: decoded },
        { applicationId: decoded },
      ],
      approvalStatus: "approved",
    }).lean()

    if (!member || !hasFullMemberAccess(member)) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    return NextResponse.json({
      id: member.icPassport,
      fullName: member.fullName,
      membershipType: member.membershipType,
      membershipLabel: getMembershipLabel(member.membershipType),
      company: member.company || member.university || "",
      occupation: member.occupation || "",
      memberId: member.memberId || member.certificateNumber || null,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load member"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
