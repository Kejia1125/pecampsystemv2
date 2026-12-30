import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { PaymentTransactionModel } from "@/lib/models/payment-transaction"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { getMembershipLabel } from "@/lib/membership-config"
import { formatPaymentMethod, formatPaymentStatus } from "@/lib/payment-config"
import { buildOfficialReceiptNumber } from "@/lib/receipt-template-shared"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const ic = normalizeIcPassport(session.icPassport)
    const member = await MembershipApplicationModel.findOne({
      $or: [{ icPassport: session.icPassport }, { icPassport: ic }],
    })

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    const renewals = await MembershipRenewalModel.find({
      icPassport: member.icPassport,
    })
      .sort({ submittedDate: -1 })
      .lean()

    const transactions = await PaymentTransactionModel.find({
      applicationId: member.applicationId,
      paymentStatus: "paid",
    }).lean()

    const findTransaction = (
      paymentType: "registration" | "renewal",
      renewalId?: string
    ) =>
      transactions.find((transaction) =>
        paymentType === "registration"
          ? transaction.paymentType === "registration"
          : transaction.paymentType === "renewal" &&
            transaction.renewalId === renewalId
      )

    const records = []

    if (member.paymentAmount > 0) {
      const transaction = findTransaction("registration")
      records.push({
        id: `${member._id.toString()}-registration`,
        memberId: member.memberId ?? null,
        referenceId: member.applicationId,
        paymentType: "registration" as const,
        membershipLabel: getMembershipLabel(member.membershipType),
        amount: member.paymentAmount,
        paymentDate: member.paymentVerifiedDate ?? member.applicationDate,
        paymentVerifiedDate: member.paymentVerifiedDate?.toISOString() ?? null,
        paymentStatus: member.paymentStatus,
        paymentStatusLabel: formatPaymentStatus(member.paymentStatus),
        rejectionReason: member.paymentRejectionReason,
        receiptNumber: buildOfficialReceiptNumber(
          member.memberId,
          member.paymentVerifiedDate ?? member.applicationDate,
          member.applicationId
        ),
        paymentMethod: transaction?.paymentMethod ?? null,
        paymentMethodLabel: formatPaymentMethod(transaction?.paymentMethod),
        transactionId: transaction?.transactionId ?? null,
        gatewayReference: transaction?.gatewayReference ?? null,
      })
    }

    for (const renewal of renewals) {
      const transaction = findTransaction("renewal", renewal.renewalId)
      records.push({
        id: renewal._id.toString(),
        memberId: member.memberId ?? null,
        referenceId: renewal.renewalId,
        paymentType: "renewal" as const,
        membershipLabel: getMembershipLabel(renewal.membershipType),
        amount: renewal.amount,
        paymentDate: renewal.paymentVerifiedDate ?? renewal.submittedDate,
        paymentVerifiedDate: renewal.paymentVerifiedDate?.toISOString() ?? null,
        paymentStatus: renewal.paymentStatus,
        paymentStatusLabel: formatPaymentStatus(renewal.paymentStatus),
        rejectionReason: renewal.paymentRejectionReason,
        receiptNumber: buildOfficialReceiptNumber(
          member.memberId,
          renewal.paymentVerifiedDate ?? renewal.submittedDate,
          renewal.renewalId
        ),
        paymentMethod: transaction?.paymentMethod ?? null,
        paymentMethodLabel: formatPaymentMethod(transaction?.paymentMethod),
        transactionId: transaction?.transactionId ?? null,
        gatewayReference: transaction?.gatewayReference ?? null,
      })
    }

    records.sort((a, b) => {
      const aPending =
        a.paymentStatus === "pending" || a.paymentStatus === "pending_verification"
          ? 0
          : 1
      const bPending =
        b.paymentStatus === "pending" || b.paymentStatus === "pending_verification"
          ? 0
          : 1
      if (aPending !== bPending) return aPending - bPending
      return new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
    })

    return NextResponse.json(records)
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load payments"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
