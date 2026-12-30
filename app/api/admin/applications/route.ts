import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import {
  getMembershipLabel,
  isNonExpiringMembership,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { formatPaymentStatus } from "@/lib/payment-config"
import {
  computeMemberExpiryDate,
  deriveMemberStatus,
} from "@/lib/member-profile"
import { getMemberAccessState } from "@/lib/member-access"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { serializeBackgroundFields } from "@/lib/membership-background"
import { getMembershipTenure } from "@/lib/membership-eligibility"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const applications = await MembershipApplicationModel.find()
      .sort({ createdAt: -1 })
      .lean()

    const sortedApplications = [...applications].sort((a, b) => {
      const aPending = a.approvalStatus === "pending" ? 0 : 1
      const bPending = b.approvalStatus === "pending" ? 0 : 1
      if (aPending !== bPending) return aPending - bPending
      return (
        new Date(b.applicationDate).getTime() - new Date(a.applicationDate).getTime()
      )
    })

    return NextResponse.json(
      sortedApplications.map((app) => {
        const membershipType = app.membershipType as RegistrationMembershipType
        const approvalDate = app.approvalDate ?? app.applicationDate
        const expiryDate = computeMemberExpiryDate(membershipType, approvalDate)
        const access = getMemberAccessState({
          approvalStatus: app.approvalStatus,
          membershipType,
          approvalDate,
          accountActive: app.accountActive,
        })
        const memberActive = access.hasFullAccess
        const tenure = getMembershipTenure(app.applicationDate)

        return {
          id: app._id.toString(),
          applicationId: app.applicationId,
          memberId: app.memberId ?? null,
          name: app.fullName,
          email: app.email,
          phone: app.phone,
          icPassport: app.icPassport,
          membershipType: app.membershipType,
          membershipLabel: getMembershipLabel(app.membershipType),
          status: app.approvalStatus,
          memberStatus: deriveMemberStatus(
            app.approvalStatus,
            membershipType,
            approvalDate,
            app.accountActive
          ),
          memberActive,
          accountActive: app.accountActive,
          isLifetime: isNonExpiringMembership(membershipType),
          expiryDate: expiryDate?.toISOString() ?? null,
          paymentStatus: app.paymentStatus,
          paymentStatusLabel: formatPaymentStatus(app.paymentStatus),
          applicationDate: app.applicationDate,
          approvalDate: app.approvalDate,
          adminRemarks: app.adminRemarks,
          paymentAmount: app.paymentAmount,
          paymentRemarks: app.paymentRemarks,
          dateOfBirth: app.dateOfBirth,
          gender: app.gender,
          occupation: app.occupation,
          company: app.company,
          ...serializeBackgroundFields(app),
          memberSince: tenure.memberSince,
          memberSinceYear: tenure.memberSinceYear,
          consecutiveMembershipYears: tenure.consecutiveYears,
          certificateIssued: Boolean(app.certificateIssued),
          certificateNumber: app.certificateNumber ?? null,
          certificateIssueDate: app.certificateIssueDate ?? null,
          studentProof: app.studentProofPath
            ? {
                originalName: app.studentProofOriginalName ?? "Student proof",
                viewUrl: `/api/uploads/proofs/${app.studentProofPath.split("/").pop()}`,
                mimeType: app.studentProofMimeType,
              }
            : null,
        }
      })
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch applications"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
