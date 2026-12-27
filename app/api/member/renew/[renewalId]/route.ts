import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { getMembershipLabel } from "@/lib/membership-config"
import { formatPaymentStatus } from "@/lib/payment-config"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ renewalId: string }> }
) {
  try {
    const { renewalId } = await params

    await connectDB()

    const renewal = await MembershipRenewalModel.findOne({ renewalId })
    if (!renewal) {
      return NextResponse.json({ error: "Renewal not found" }, { status: 404 })
    }

    return NextResponse.json({
      renewalId: renewal.renewalId,
      memberName: renewal.memberName,
      membershipType: renewal.membershipType,
      membershipLabel: getMembershipLabel(renewal.membershipType),
      amount: renewal.amount,
      paymentStatus: renewal.paymentStatus,
      paymentStatusLabel: formatPaymentStatus(renewal.paymentStatus),
      submittedDate: renewal.submittedDate,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load renewal"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
