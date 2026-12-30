import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { createAdminNotification, createMemberNotification } from "@/lib/notification-utils"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  sendPaymentNotificationEmail,
  trySendEmail,
} from "@/lib/email"
import { buildCertificateNumber } from "@/lib/certificate-utils"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    const body = await request.json()
    const { action, rejectionReason, paymentType } = body as {
      action: "verify" | "reject"
      rejectionReason?: string
      paymentType?: "registration" | "renewal"
    }

    if (!["verify", "reject"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    if (action === "reject" && !rejectionReason?.trim()) {
      return NextResponse.json(
        { error: "Rejection reason is required" },
        { status: 400 }
      )
    }

    await connectDB()
    const now = new Date()

    if (paymentType === "renewal") {
      const renewal = await MembershipRenewalModel.findById(id)
      if (!renewal) {
        return NextResponse.json({ error: "Renewal not found" }, { status: 404 })
      }

      if (renewal.paymentStatus !== "pending_verification") {
        return NextResponse.json(
          { error: "Payment has already been reviewed" },
          { status: 400 }
        )
      }

      if (action === "verify") {
        renewal.paymentStatus = "verified"
        renewal.paymentVerifiedDate = now
        renewal.paymentRejectionReason = undefined

        const member = await MembershipApplicationModel.findOne({
          icPassport: renewal.icPassport,
        })

        if (member) {
          const currentExpiry = renewal.currentExpiryDate
            ? new Date(renewal.currentExpiryDate)
            : null
          member.approvalDate =
            currentExpiry && currentExpiry.getTime() > now.getTime()
              ? currentExpiry
              : now
          member.accountActive = true
          if (renewal.upgradeToLifetime || renewal.membershipType === "lifetime") {
            member.membershipType = "lifetime"
            member.paymentAmount = renewal.amount
            if (member.memberId) {
              member.certificateMemberId = member.memberId
              if (member.certificateIssued) {
                member.certificateNumber = buildCertificateNumber(
                  member.memberId,
                  member.certificateIssueDate
                )
              }
            }
          }
          await member.save()
        }
      } else {
        renewal.paymentStatus = "rejected"
        renewal.paymentRejectionReason = rejectionReason!.trim()
        renewal.paymentVerifiedDate = now
      }

      await renewal.save()

      const renewalMember = await MembershipApplicationModel.findOne({
        icPassport: renewal.icPassport,
      })

      if (action === "verify") {
        await createMemberNotification({
          icPassport: renewal.icPassport,
          type: "renewal_verified",
          title: "Renewal payment verified",
          message: `Your membership renewal (${renewal.renewalId}) has been verified. Your membership is now extended.`,
          href: "/member/payment",
          referenceId: renewal.renewalId,
        })
        if (renewalMember?.email) {
          await trySendEmail(
            () =>
              sendPaymentNotificationEmail({
                to: renewalMember.email,
                fullName: renewalMember.fullName,
                title: "PECAMP renewal payment verified",
                message: `Your membership renewal (${renewal.renewalId}) has been verified. Your membership is now extended.`,
              }),
            `renewal payment email for ${renewalMember.email}`
          )
        }
      } else {
        await createMemberNotification({
          icPassport: renewal.icPassport,
          type: "renewal_rejected",
          title: "Renewal payment rejected",
          message: `Your renewal payment was rejected: ${rejectionReason!.trim()}`,
          href: "/member/payment",
          referenceId: renewal.renewalId,
        })
        if (renewalMember?.email) {
          await trySendEmail(
            () =>
              sendPaymentNotificationEmail({
                to: renewalMember.email,
                fullName: renewalMember.fullName,
                title: "PECAMP renewal payment rejected",
                message: `Your renewal payment was rejected: ${rejectionReason!.trim()}\n\nPlease re-apply or contact admin.`,
              }),
            `renewal payment rejection email for ${renewalMember.email}`
          )
        }
      }

      return NextResponse.json({
        success: true,
        applicationId: renewal.renewalId,
        paymentStatus: renewal.paymentStatus,
      })
    }

    const application = await MembershipApplicationModel.findById(id)
    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    if (application.paymentStatus !== "pending_verification") {
      return NextResponse.json(
        { error: "Payment has already been reviewed" },
        { status: 400 }
      )
    }

    if (action === "verify") {
      application.paymentStatus = "verified"
      application.paymentVerifiedDate = now
      application.paymentRejectionReason = undefined
    } else {
      application.paymentStatus = "rejected"
      application.paymentRejectionReason = rejectionReason!.trim()
      application.paymentVerifiedDate = now
    }

    await application.save()

    if (action === "verify") {
      await createMemberNotification({
        icPassport: application.icPassport,
        type: "payment_verified",
        title: "Payment verified",
        message: `Your membership payment (${application.applicationId}) has been verified. Your application is now pending final approval.`,
        href: "/member/payment",
        referenceId: application.applicationId,
      })
      await trySendEmail(
        () =>
          sendPaymentNotificationEmail({
            to: application.email,
            fullName: application.fullName,
            title: "PECAMP membership payment verified",
            message: `Your membership payment (${application.applicationId}) has been verified. Your application is now pending final approval.`,
          }),
        `payment verified email for ${application.email}`
      )
      await trySendEmail(
        () =>
          notifyAdminPendingMembershipApproval(
            application.applicationId,
            application.fullName
          ),
        `admin pending approval notice for ${application.applicationId}`
      )
    } else {
      await createMemberNotification({
        icPassport: application.icPassport,
        type: "payment_rejected",
        title: "Payment rejected",
        message: `Your payment was rejected: ${rejectionReason!.trim()}`,
        href: "/member/payment",
        referenceId: application.applicationId,
      })
      await trySendEmail(
        () =>
          sendPaymentNotificationEmail({
            to: application.email,
            fullName: application.fullName,
            title: "PECAMP membership payment rejected",
            message: `Your payment was rejected: ${rejectionReason!.trim()}\n\nPlease re-apply or contact admin.`,
          }),
        `payment rejected email for ${application.email}`
      )
    }

    return NextResponse.json({
      success: true,
      applicationId: application.applicationId,
      paymentStatus: application.paymentStatus,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update payment"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
