import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { ADMIN_DISPLAY_NAME, ADMIN_MESSAGE_ID } from "@/lib/message-utils"
import { hasFullMemberAccess } from "@/lib/member-access"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const ic = normalizeIcPassport(session.icPassport)
    const approvedMembers = await MembershipApplicationModel.find({
      approvalStatus: "approved",
      icPassport: { $nin: [session.icPassport, ic] },
    })
      .select(
        "icPassport fullName membershipType approvalStatus approvalDate applicationDate applicationId certificateNumber company accountActive"
      )
      .lean()

    const members = approvedMembers
      .filter((member) => hasFullMemberAccess(member))
      .sort((a, b) =>
        a.fullName.localeCompare(b.fullName, undefined, { sensitivity: "base" })
      )

    return NextResponse.json({
      recipients: [
        {
          id: ADMIN_MESSAGE_ID,
          name: ADMIN_DISPLAY_NAME,
          role: "admin" as const,
        },
        ...members.map((member) => ({
          id: member.icPassport,
          name: member.fullName,
          icPassport: member.icPassport,
          applicationId: member.applicationId,
          certificateNumber: member.certificateNumber ?? null,
          institution: member.company ?? "",
          role: "member" as const,
        })),
      ],
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load recipients"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
