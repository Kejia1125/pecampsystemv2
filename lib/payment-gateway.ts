import { generatePaymentSessionId, generateTransactionId } from "@/lib/auth"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import {
  PaymentTransactionModel,
  type PaymentMethod,
  type PaymentPurpose,
} from "@/lib/models/payment-transaction"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import {
  notifyAdminNewApplication,
  sendPaymentNotificationEmail,
  trySendEmail,
} from "@/lib/email"
import { createMemberNotification } from "@/lib/notification-utils"
import { getMembershipLabel } from "@/lib/membership-config"

export async function createPaymentSession({
  paymentType,
  applicationId,
  applicationRef,
  renewalId,
  renewalRef,
  amount,
}: {
  paymentType: PaymentPurpose
  applicationId: string
  applicationRef: string
  renewalId?: string
  renewalRef?: string
  amount: number
}) {
  await connectDB()

  const existing = await PaymentTransactionModel.findOne({
    paymentType,
    applicationId,
    ...(renewalId ? { renewalId } : {}),
    paymentStatus: "pending",
  }).sort({ createdAt: -1 })

  if (existing) {
    return existing
  }

  return PaymentTransactionModel.create({
    transactionId: generateTransactionId(),
    sessionId: generatePaymentSessionId(),
    paymentType,
    applicationId,
    applicationRef,
    renewalId,
    renewalRef,
    amount,
    paymentStatus: "pending",
  })
}

export async function getPaymentSession(sessionId: string) {
  await connectDB()
  const payment = await PaymentTransactionModel.findOne({ sessionId }).lean()
  if (!payment) return null

  const application = await MembershipApplicationModel.findOne({
    applicationId: payment.applicationId,
  }).lean()
  if (!application) return null

  return {
    sessionId: payment.sessionId,
    transactionId: payment.transactionId,
    paymentType: payment.paymentType,
    applicationId: payment.applicationId,
    renewalId: payment.renewalId ?? null,
    amount: payment.amount,
    paymentStatus: payment.paymentStatus,
    paymentMethod: payment.paymentMethod ?? null,
    memberName: application.fullName,
    email: application.email,
    membershipType: application.membershipType,
    membershipLabel: getMembershipLabel(application.membershipType),
  }
}

export async function completePaymentSession(
  sessionId: string,
  paymentMethod: PaymentMethod
) {
  await connectDB()

  const payment = await PaymentTransactionModel.findOne({ sessionId })
  if (!payment) {
    throw new Error("Payment session not found")
  }

  const application = await MembershipApplicationModel.findOne({
    applicationId: payment.applicationId,
  })
  if (!application) {
    throw new Error("Application not found")
  }

  if (payment.paymentStatus === "paid") {
    return {
      payment,
      application,
      redirectUrl:
        payment.paymentType === "renewal" && payment.renewalId
          ? `/member/renew/confirmation?renewalId=${payment.renewalId}`
          : `/register/confirmation?applicationId=${payment.applicationId}`,
    }
  }

  const now = new Date()
  payment.paymentMethod = paymentMethod
  payment.paymentStatus = "paid"
  payment.paymentDate = now
  payment.gatewayReference = `GW-${Date.now()}`
  await payment.save()

  if (payment.paymentType === "renewal" && payment.renewalId) {
    const renewal = await MembershipRenewalModel.findOne({
      renewalId: payment.renewalId,
    })
    if (!renewal) {
      throw new Error("Renewal not found")
    }

    renewal.paymentStatus = "verified"
    renewal.paymentVerifiedDate = now
    renewal.paymentRejectionReason = undefined
    await renewal.save()

    const currentExpiry = renewal.currentExpiryDate
      ? new Date(renewal.currentExpiryDate)
      : null
    application.approvalDate =
      currentExpiry && currentExpiry.getTime() > now.getTime()
        ? currentExpiry
        : now
    await application.save()

    await createMemberNotification({
      icPassport: application.icPassport,
      type: "renewal_verified",
      title: "Renewal payment successful",
      message: `Your membership renewal (${renewal.renewalId}) has been paid. Your membership is now extended.`,
      href: "/member/payment",
      referenceId: renewal.renewalId,
    })

    await trySendEmail(
      () =>
        sendPaymentNotificationEmail({
          to: application.email,
          fullName: application.fullName,
          title: "PECAMP renewal payment successful",
          message: `Your membership renewal (${renewal.renewalId}) has been paid. Your membership is now extended.`,
        }),
      `renewal payment email for ${application.email}`
    )

    return {
      payment,
      application,
      redirectUrl: `/member/renew/confirmation?renewalId=${renewal.renewalId}`,
    }
  }

  application.paymentStatus = "verified"
  application.paymentVerifiedDate = now
  application.paymentRejectionReason = undefined
  await application.save()

  await AdminNotificationModel.create({
    type: "new_application",
    applicationId: application.applicationId,
    memberName: application.fullName,
    message: `New membership application from ${application.fullName} (${application.applicationId}) has been paid and requires approval.`,
  })

  await trySendEmail(
    () => notifyAdminNewApplication(application.applicationId, application.fullName),
    `admin payment notice for ${application.applicationId}`
  )

  await createMemberNotification({
    icPassport: application.icPassport,
    type: "payment_verified",
    title: "Payment successful",
    message: `Your membership payment (${application.applicationId}) was successful. Your application is now pending approval.`,
    href: "/login",
    referenceId: application.applicationId,
  })

  await trySendEmail(
    () =>
      sendPaymentNotificationEmail({
        to: application.email,
        fullName: application.fullName,
        title: "PECAMP membership payment successful",
        message: `Your membership payment (${application.applicationId}) was successful. Your application is now pending approval.`,
      }),
    `registration payment email for ${application.email}`
  )

  return {
    payment,
    application,
    redirectUrl: `/register/confirmation?applicationId=${application.applicationId}`,
  }
}
