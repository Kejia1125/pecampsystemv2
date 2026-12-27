import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getMembershipLabel, type RegistrationMembershipType } from "@/lib/membership-config"
import { hasFullMemberAccess } from "@/lib/member-access"
import { getCertificateTemplate } from "@/lib/certificate-template"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const [applications, template] = await Promise.all([
      MembershipApplicationModel.find({ approvalStatus: "approved" }).lean(),
      getCertificateTemplate(),
    ])

    const members = applications.map((app) => {
      const membershipType = app.membershipType as RegistrationMembershipType
      const approvalDate = new Date(app.approvalDate ?? app.applicationDate)
      return {
        id: app._id.toString(),
        name: app.fullName,
        email: app.email,
        icPassport: app.icPassport,
        memberId: app.memberId ?? null,
        company: app.company,
        membershipType,
        membershipLabel: getMembershipLabel(membershipType),
        memberActive: hasFullMemberAccess({
          approvalStatus: app.approvalStatus,
          membershipType,
          approvalDate,
          accountActive: app.accountActive,
        }),
        paymentStatus: app.paymentStatus,
        certificateIssued: Boolean(app.certificateIssued),
        certificateNumber: app.certificateNumber ?? null,
        certificateIssueDate: app.certificateIssueDate?.toISOString() ?? null,
        approvalDate: approvalDate.toISOString(),
        certificateRecipientName: app.certificateRecipientName ?? app.fullName,
        certificateMemberId:
          app.certificateMemberId ?? app.memberId ?? app.icPassport,
        sortDate: new Date(
          app.certificateIssued
            ? app.certificateIssueDate ?? approvalDate
            : approvalDate
        ).toISOString(),
      }
    })

    members.sort((a, b) => {
      if (a.certificateIssued !== b.certificateIssued) {
        return a.certificateIssued ? 1 : -1
      }
      return new Date(b.sortDate).getTime() - new Date(a.sortDate).getTime()
    })

    return NextResponse.json({
      members: members.map(({ sortDate: _sortDate, ...member }) => member),
      template,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load certificates"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
