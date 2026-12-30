import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import { generateRenewalId } from "@/lib/auth"
import { requireMemberSession } from "@/lib/member-access"
import { createMemberNotification } from "@/lib/notification-utils"
import {
  getMembershipFee,
  isNonExpiringMembership,
} from "@/lib/membership-config"
import { computeMemberExpiryDate } from "@/lib/member-profile"
import { saveProofFile } from "@/lib/upload"
import { getOrdinaryLifetimeEligibility } from "@/lib/membership-eligibility"
import { notifyAdminPendingRenewal, trySendEmail } from "@/lib/email"

export async function POST(request: Request) {
  try {
    const access = await requireMemberSession()
    if ("error" in access) return access.error

    const formData = await request.formData()
    const paymentRemarks = formData.get("paymentRemarks")?.toString()?.trim() ?? ""
    const proofFile = formData.get("proofOfPayment")
    const upgradeToLifetime = formData.get("upgradeToLifetime") === "true"

    await connectDB()

    const member = access.member

    if (member.approvalStatus !== "approved") {
      return NextResponse.json(
        { error: "Your membership must be approved to submit a renewal" },
        { status: 400 }
      )
    }

    if (isNonExpiringMembership(member.membershipType)) {
      return NextResponse.json(
        { error: "This membership does not require renewal" },
        { status: 400 }
      )
    }

    const existingPending = await MembershipRenewalModel.findOne({
      icPassport: member.icPassport,
      paymentStatus: { $in: ["pending", "pending_verification"] },
    }).sort({ submittedDate: -1 })

    if (existingPending) {
      return NextResponse.json(
        {
          error: "You already have a renewal pending verification",
          renewalId: existingPending.renewalId,
        },
        { status: 409 }
      )
    }

    if (!(proofFile instanceof File) || proofFile.size === 0) {
      return NextResponse.json(
        { error: "Proof of payment is required (PDF, JPG, or PNG)" },
        { status: 400 }
      )
    }

    const eligibility = await getOrdinaryLifetimeEligibility(member)
    if (upgradeToLifetime && !eligibility.eligible) {
      return NextResponse.json(
        { error: "Lifetime membership is available after 3 continuous years of ordinary membership" },
        { status: 400 }
      )
    }

    const renewalId = generateRenewalId()
    const renewalType = upgradeToLifetime ? "lifetime" : member.membershipType
    const amount = getMembershipFee(renewalType)
    const currentExpiryDate = computeMemberExpiryDate(
      member.membershipType,
      member.approvalDate ?? member.applicationDate
    )

    const saved = await saveProofFile(proofFile, renewalId)

    await MembershipRenewalModel.create({
      renewalId,
      icPassport: member.icPassport,
      memberName: member.fullName,
      membershipType: renewalType,
      amount,
      upgradeToLifetime,
      currentExpiryDate: currentExpiryDate ?? undefined,
      paymentStatus: "pending_verification",
      proofOfPaymentPath: saved.storedPath,
      proofOfPaymentOriginalName: saved.originalName,
      proofOfPaymentMimeType: saved.mimeType,
      paymentRemarks: paymentRemarks || undefined,
    })

    await AdminNotificationModel.create({
      type: "renewal_request",
      applicationId: renewalId,
      memberName: member.fullName,
      message: `Membership renewal from ${member.fullName} (${renewalId}) requires payment verification.`,
    })

    await createMemberNotification({
      icPassport: member.icPassport,
      type: "renewal_submitted",
      title: "Renewal submitted",
      message: `Your membership renewal (${renewalId}) has been submitted and is pending payment verification.`,
      href: `/member/renew/confirmation?renewalId=${renewalId}`,
      referenceId: renewalId,
    })

    after(() =>
      trySendEmail(
        () => notifyAdminPendingRenewal(renewalId, member.fullName),
        `admin renewal notice for ${renewalId}`
      )
    )

    await createMemberNotification({
      icPassport: member.icPassport,
      type: "renewal_submitted",
      title: "Renewal submitted",
      message: `Your membership renewal (${renewalId}) has been submitted and is pending payment verification.`,
      href: `/member/renew/confirmation?renewalId=${renewalId}`,
      referenceId: renewalId,
    })

    return NextResponse.json({
      renewalId,
      redirectUrl: `/member/renew/confirmation?renewalId=${renewalId}`,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Renewal submission failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
