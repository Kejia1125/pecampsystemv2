import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getMembershipLabel } from "@/lib/membership-config"
import {
  formatApprovalStatus,
  formatPaymentStatus,
} from "@/lib/payment-config"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ applicationId: string }> }
) {
  try {
    const { applicationId } = await params
    await connectDB()

    const application = await MembershipApplicationModel.findOne({ applicationId }).lean()
    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    const proofFilename = application.proofOfPaymentPath?.split("/").pop()

    return NextResponse.json({
      applicationId: application.applicationId,
      memberId: application.memberId ?? null,
      fullName: application.fullName,
      email: application.email,
      membershipType: application.membershipType,
      membershipLabel: getMembershipLabel(application.membershipType),
      applicationDate: application.applicationDate,
      approvalStatus: application.approvalStatus,
      approvalStatusLabel: formatApprovalStatus(application.approvalStatus),
      paymentStatus: application.paymentStatus,
      paymentStatusLabel: formatPaymentStatus(application.paymentStatus),
      paymentAmount: application.paymentAmount,
      paymentRemarks: application.paymentRemarks,
      proofOfPayment: application.proofOfPaymentPath
        ? {
            originalName: application.proofOfPaymentOriginalName,
            viewUrl: `/api/uploads/proofs/${proofFilename}`,
          }
        : null,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load application"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
