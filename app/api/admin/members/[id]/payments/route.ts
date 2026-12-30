import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { getMembershipLabel } from "@/lib/membership-config"
import { formatPaymentStatus } from "@/lib/payment-config"
import { denyUnlessAdmin } from "@/lib/admin-auth"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    await connectDB()

    const member = await MembershipApplicationModel.findById(id).lean()
    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    const renewals = await MembershipRenewalModel.find({
      icPassport: member.icPassport,
    })
      .sort({ submittedDate: -1 })
      .lean()

    const records = [
      {
        id: member._id.toString(),
        paymentType: "registration" as const,
        membershipType: member.membershipType,
        membershipLabel: getMembershipLabel(member.membershipType),
        amount: member.paymentAmount,
        paymentStatus: member.paymentStatus,
        paymentStatusLabel: formatPaymentStatus(member.paymentStatus),
        submittedDate: member.applicationDate,
        paymentVerifiedDate: member.paymentVerifiedDate ?? null,
        paymentRemarks: member.paymentRemarks ?? "",
      },
      ...renewals.map((renewal) => ({
        id: renewal._id.toString(),
        paymentType: "renewal" as const,
        membershipType: renewal.membershipType,
        membershipLabel: getMembershipLabel(renewal.membershipType),
        amount: renewal.amount,
        paymentStatus: renewal.paymentStatus,
        paymentStatusLabel: formatPaymentStatus(renewal.paymentStatus),
        submittedDate: renewal.submittedDate,
        paymentVerifiedDate: renewal.paymentVerifiedDate ?? null,
        paymentRemarks: renewal.paymentRemarks ?? "",
      })),
    ].sort(
      (left, right) =>
        new Date(String(right.submittedDate)).getTime() -
        new Date(String(left.submittedDate)).getTime()
    )

    return NextResponse.json(records)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load payment history"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
