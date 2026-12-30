import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { getMembershipLabel } from "@/lib/membership-config"
import { formatPaymentStatus } from "@/lib/payment-config"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import { denyUnlessAdmin } from "@/lib/admin-auth"

function buildProofOfPayment(record: Record<string, unknown>) {
  const proofPath = record.proofOfPaymentPath as string | undefined
  if (!proofPath) return null

  const proofFilename = proofPath.split("/").pop()
  return {
    originalName: record.proofOfPaymentOriginalName,
    mimeType: record.proofOfPaymentMimeType,
    viewUrl: `/api/uploads/proofs/${proofFilename}`,
    downloadUrl: `/api/uploads/proofs/${proofFilename}?download=1`,
  }
}

function mapApplication(app: Record<string, unknown>) {
  return {
    id: (app._id as { toString(): string }).toString(),
    paymentType: "registration" as const,
    applicationId: app.applicationId,
    memberId: (app.memberId as string | undefined) ?? null,
    memberName: app.fullName,
    icPassport: app.icPassport,
    certificateNumber: (app.certificateNumber as string | undefined) ?? null,
    institution: (app.company as string | undefined) ?? "",
    email: app.email,
    phone: (app.phone as string | undefined) ?? "",
    membershipType: app.membershipType,
    membershipLabel: getMembershipLabel(
      app.membershipType as Parameters<typeof getMembershipLabel>[0]
    ),
    amount: app.paymentAmount,
    paymentStatus: app.paymentStatus,
    paymentStatusLabel: formatPaymentStatus(app.paymentStatus as string),
    approvalStatus: app.approvalStatus,
    applicationDate: app.applicationDate,
    paymentRemarks: app.paymentRemarks,
    paymentVerifiedDate: app.paymentVerifiedDate,
    paymentRejectionReason: app.paymentRejectionReason,
    proofOfPayment: buildProofOfPayment(app),
  }
}

function mapRenewal(
  renewal: Record<string, unknown>,
  member?: {
    email?: string
    approvalStatus?: string
    applicationId?: string
    memberId?: string | null
    certificateNumber?: string | null
    institution?: string
    phone?: string
  } | null
) {
  return {
    id: (renewal._id as { toString(): string }).toString(),
    paymentType: "renewal" as const,
    applicationId: member?.applicationId ?? renewal.renewalId,
    memberId: member?.memberId ?? null,
    renewalId: renewal.renewalId,
    memberName: renewal.memberName,
    icPassport: renewal.icPassport,
    certificateNumber: member?.certificateNumber ?? null,
    institution: member?.institution ?? "",
    email: member?.email ?? "",
    phone: member?.phone ?? "",
    membershipType: renewal.membershipType,
    membershipLabel: getMembershipLabel(
      renewal.membershipType as Parameters<typeof getMembershipLabel>[0]
    ),
    amount: renewal.amount,
    paymentStatus: renewal.paymentStatus,
    paymentStatusLabel: formatPaymentStatus(renewal.paymentStatus as string),
    approvalStatus: member?.approvalStatus ?? "approved",
    applicationDate: renewal.submittedDate,
    paymentRemarks: renewal.paymentRemarks,
    paymentVerifiedDate: renewal.paymentVerifiedDate,
    paymentRejectionReason: renewal.paymentRejectionReason,
    proofOfPayment: buildProofOfPayment(renewal),
  }
}

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const [applications, renewals] = await Promise.all([
      MembershipApplicationModel.find({
        paymentAmount: { $gt: 0 },
      })
        .sort({ createdAt: -1 })
        .lean(),
      MembershipRenewalModel.find({})
        .sort({ submittedDate: -1 })
        .lean(),
    ])

    const memberIndex = await getMemberSearchIndex()
    const renewalIcs = renewals.map((renewal) => renewal.icPassport)
    const members = renewalIcs.length
      ? await MembershipApplicationModel.find({
          icPassport: { $in: renewalIcs },
        })
          .select({
            icPassport: 1,
            email: 1,
            approvalStatus: 1,
            applicationId: 1,
            memberId: 1,
            certificateNumber: 1,
            company: 1,
            phone: 1,
          })
          .lean()
      : []

    const memberByIc = new Map(
      members.map((member) => [member.icPassport, member])
    )

    const records = [
      ...applications.map((app) => mapApplication(app)),
      ...renewals.map((renewal) => {
        const member = memberByIc.get(renewal.icPassport)
        const profile = lookupMemberSearchProfile(memberIndex, renewal.icPassport)
        return mapRenewal(renewal, {
          email: member?.email,
          approvalStatus: member?.approvalStatus,
          applicationId: profile?.applicationId ?? member?.applicationId,
          memberId: profile?.memberId ?? member?.memberId ?? null,
          certificateNumber: profile?.certificateNumber ?? member?.certificateNumber ?? null,
          institution: profile?.institution ?? member?.company ?? "",
          phone: member?.phone ?? "",
        })
      }),
    ].sort((a, b) => {
      const aPending =
        a.paymentStatus === "pending" || a.paymentStatus === "pending_verification"
          ? 0
          : 1
      const bPending =
        b.paymentStatus === "pending" || b.paymentStatus === "pending_verification"
          ? 0
          : 1
      if (aPending !== bPending) return aPending - bPending
      return (
        new Date(String(b.applicationDate)).getTime() -
        new Date(String(a.applicationDate)).getTime()
      )
    })

    return NextResponse.json(records)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch payments"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
