import nodemailer from "nodemailer"
import { connectDB } from "@/lib/mongodb"
import { EmailOutboxModel } from "@/lib/models/email-outbox"
import { AdminUserModel } from "@/lib/models/admin-user"

const EMAIL_FOOTER_TEXT = [
  "--",
  "PECAMP",
  "Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia",
  "ROS Registration Number: PPM-004-10-04092007",
  "https://pecamp.org",
  "This is an automated email. Please do not reply directly to this message.",
].join("\n")

const EMAIL_FOOTER_HTML = `
  <div style="margin-top:28px;padding-top:16px;border-top:1px solid #dee2e6;color:#6c757d;font-size:12px;line-height:1.5;">
    <p style="margin:0 0 4px;font-weight:bold;color:#343a40;">PECAMP</p>
    <p style="margin:0;">Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia</p>
    <p style="margin:0;">ROS Registration Number: PPM-004-10-04092007</p>
    <p style="margin:0;"><a href="https://pecamp.org" style="color:#198754;text-decoration:none;">https://pecamp.org</a></p>
    <p style="margin:8px 0 0;">This is an automated email. Please do not reply directly to this message.</p>
  </div>
`

export function getPublicAppUrl() {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "")
}

type EmailPayload = {
  to: string
  subject: string
  body: string
  html?: string
  inviteUrl?: string
  actionLabel?: string
}

function getSmtpConfig() {
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS?.trim()
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com"
  const port = Number(process.env.SMTP_PORT ?? "587")
  const secure = process.env.SMTP_SECURE === "true" || port === 465
  const from =
    process.env.SMTP_FROM?.trim() ||
    (user ? `PECAMP <${user}>` : "PECAMP <noreply@pecamp.org>")

  return { user, pass, host, port, secure, from }
}

function createTransport() {
  const { user, pass, host, port, secure } = getSmtpConfig()

  if (!user || !pass) {
    throw new Error(
      "Email is not configured. Set SMTP_USER and SMTP_PASS in .env.local."
    )
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  })
}

function withEmailFooter(body: string) {
  const trimmed = body.trim()
  if (trimmed.includes("This is an automated email. Please do not reply directly to this message.")) {
    return trimmed
  }
  return `${trimmed}\n\n${EMAIL_FOOTER_TEXT}`
}

function textToHtml(body: string, inviteUrl?: string, actionLabel?: string) {
  const escaped = body
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br />")

  const inviteButton = inviteUrl
    ? `<p style="margin:24px 0;"><a href="${inviteUrl}" style="display:inline-block;background:#198754;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:6px;">${actionLabel ?? "Set password and continue"}</a></p>`
    : ""

  return `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#212529;">${escaped}${inviteButton}${EMAIL_FOOTER_HTML}</div>`
}

export function isEmailConfigured() {
  const { user, pass } = getSmtpConfig()
  return Boolean(user && pass)
}

export async function trySendEmail(
  send: () => Promise<void>,
  context: string
) {
  try {
    await send()
    return true
  } catch (error) {
    console.error(`[Email] ${context}`, error)
    return false
  }
}

export async function sendEmail({
  to,
  subject,
  body,
  html,
  inviteUrl,
  actionLabel,
}: EmailPayload) {
  const { from } = getSmtpConfig()
  const transporter = createTransport()
  const text = withEmailFooter(body)

  await transporter.sendMail({
    from,
    to,
    subject,
    text,
    html: html ?? textToHtml(body, inviteUrl, actionLabel),
  })

  try {
    await connectDB()
    await EmailOutboxModel.create({ to, subject, body: text, inviteUrl })
  } catch (error) {
    console.error("[Email] Failed to store outbox copy", error)
  }
}

async function getAdminRecipientEmails() {
  await connectDB()
  const admins = await AdminUserModel.find({ isActive: true }).select("email").lean()
  const recipients = new Set(
    admins
      .map((admin) => admin.email?.trim().toLowerCase())
      .filter((email): email is string => Boolean(email))
  )

  if (recipients.size === 0) {
    recipients.add((process.env.ADMIN_EMAIL ?? "admin@pecamp.org").trim().toLowerCase())
  }

  return [...recipients]
}

export async function notifyAdminsPendingReview({
  subject,
  message,
  reviewPath,
}: {
  subject: string
  message: string
  reviewPath: string
}) {
  const reviewUrl = `${getPublicAppUrl()}${reviewPath}`
  const recipients = await getAdminRecipientEmails()
  const body = `${message}\n\nReview link:\n${reviewUrl}`

  let delivered = 0
  let lastError: unknown
  for (const to of recipients) {
    try {
      await sendEmail({
        to,
        subject,
        body,
        inviteUrl: reviewUrl,
        actionLabel: "Open admin portal",
      })
      delivered += 1
    } catch (error) {
      lastError = error
      console.error(`[Email] Failed to notify admin ${to}`, error)
    }
  }

  if (delivered === 0) {
    throw lastError instanceof Error
      ? lastError
      : new Error("Failed to notify administrators")
  }
}

export async function notifyAdminNewApplication(applicationId: string, memberName: string) {
  await notifyAdminsPendingReview({
    subject: "New Membership Application Requires Payment Verification",
    message: `A new membership application (${applicationId}) from ${memberName} has been submitted with a proof of payment. Please verify the payment in the admin portal.`,
    reviewPath: "/admin/payments",
  })
}

export async function notifyAdminPendingMembershipApproval(
  applicationId: string,
  memberName: string
) {
  await notifyAdminsPendingReview({
    subject: "Membership Application Pending Approval",
    message: `${memberName}'s payment for application ${applicationId} has been verified. The membership application is now pending approval.`,
    reviewPath: "/admin/members?tab=pending",
  })
}

export async function notifyAdminPendingRenewal(renewalId: string, memberName: string) {
  await notifyAdminsPendingReview({
    subject: "Membership Renewal Pending Verification",
    message: `A membership renewal (${renewalId}) from ${memberName} has been submitted with a proof of payment and is pending verification.`,
    reviewPath: "/admin/payments",
  })
}

export async function notifyAdminPendingEventApplication(
  applicationId: string,
  memberName: string,
  details: string
) {
  await notifyAdminsPendingReview({
    subject: "Event Application Pending Approval",
    message: `${memberName} submitted an application (${applicationId}) that is pending approval.\n\n${details}`,
    reviewPath: "/admin/events",
  })
}

export async function notifyAdminPendingOrganisationReview(
  memberName: string,
  organisationName: string
) {
  await notifyAdminsPendingReview({
    subject: "Organisation Review Pending Approval",
    message: `${memberName} entered a new organisation, ${organisationName}. Please review and standardise it.`,
    reviewPath: "/admin/members?tab=organisations",
  })
}

export async function sendApprovalEmail(
  to: string,
  fullName: string,
  memberId: string
) {
  const loginUrl = `${getPublicAppUrl()}/login`
  await sendEmail({
    to,
    subject: "PECAMP Membership Application Approved",
    body: `Dear ${fullName},\n\nYour membership application has been approved.\n\nMember ID: ${memberId}\n\nYou may now log in to the Member Portal using your member ID, IC/Passport Number, or email and password.\n\nLogin link:\n${loginUrl}\n\nWelcome to PECAMP!`,
    inviteUrl: loginUrl,
    actionLabel: "Log in to Member Portal",
  })
}

export async function sendRejectionEmail(
  to: string,
  fullName: string,
  _remarks: string
) {
  await sendEmail({
    to,
    subject: "PECAMP Membership Application Rejected",
    body: `Dear ${fullName},\n\nYour application is rejected. Please re-apply or contact admin.`,
  })
}

export async function sendEventApplicationRejectionEmail({
  to,
  fullName,
  applicationType,
  eventTitle,
  reason,
}: {
  to: string
  fullName: string
  applicationType: string
  eventTitle: string
  reason: string
}) {
  await sendEmail({
    to,
    subject: `PECAMP ${applicationType.replace(/\b\w/g, (letter) => letter.toUpperCase())} Rejected`,
    body: `Dear ${fullName},\n\nWe regret to inform you that your ${applicationType} for "${eventTitle}" has been rejected.\n\nReason: ${reason}\n\nPlease contact the administrator if you require further assistance.`,
  })
}

export async function sendFellowInviteEmail({
  to,
  fullName,
  icPassport,
  memberId,
  inviteUrl,
}: {
  to: string
  fullName: string
  icPassport: string
  memberId?: string
  inviteUrl: string
}) {
  const body = [
    `Dear ${fullName},`,
    "",
    "You have been added as a PECAMP Fellow.",
    "",
    "Login credentials:",
    ...(memberId ? [`Member ID: ${memberId}`] : []),
    `IC/Passport Number: ${icPassport}`,
    `Email: ${to}`,
    "",
    "Please click the invitation link below to set your password before entering the system:",
    inviteUrl,
    "",
    "This invitation expires in 7 days.",
    "",
    "Welcome to PECAMP!",
  ].join("\n")

  await sendEmail({
    to,
    subject: "PECAMP Fellowship Invitation",
    body,
    inviteUrl,
  })
}

export async function sendAdminInviteEmail({
  to,
  fullName,
  position,
  inviteUrl,
}: {
  to: string
  fullName: string
  position: string
  inviteUrl: string
}) {
  const body = [
    `Dear ${fullName},`,
    "",
    `You have been added as a PECAMP administrator (${position}).`,
    "",
    "Login email:",
    to,
    "",
    "Please click the invitation link below to set your password before entering the system:",
    inviteUrl,
    "",
    "This invitation expires in 7 days.",
    "",
    "Welcome to PECAMP!",
  ].join("\n")

  await sendEmail({
    to,
    subject: "PECAMP Administrator Invitation",
    body,
    inviteUrl,
  })
}

export async function sendPasswordResetEmail({
  to,
  fullName,
  resetUrl,
  accountLabel,
}: {
  to: string
  fullName: string
  resetUrl: string
  accountLabel?: string
}) {
  const body = [
    `Dear ${fullName},`,
    "",
    "We received a request to reset your PECAMP password.",
    ...(accountLabel ? ["", `Account: ${accountLabel}`] : []),
    "",
    "Click the link below to choose a new password:",
    resetUrl,
    "",
    "This link expires in 1 hour.",
    "",
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n")

  await sendEmail({
    to,
    subject: "Reset your PECAMP password",
    body,
    inviteUrl: resetUrl,
    actionLabel: "Reset password",
  })
}

export async function sendPasswordChangedEmail(to: string, fullName: string) {
  await sendEmail({
    to,
    subject: "Your PECAMP password was changed",
    body: `Dear ${fullName},\n\nYour PECAMP account password was changed successfully.\n\nIf you did not make this change, please reset your password immediately or contact the administrator.`,
  })
}

export async function sendMembershipRenewalReminderEmail({
  to,
  fullName,
  expiryDate,
  daysRemaining,
}: {
  to: string
  fullName: string
  expiryDate: string
  daysRemaining: number
}) {
  await sendEmail({
    to,
    subject: "PECAMP membership renewal reminder",
    body: `Dear ${fullName},\n\nYour PECAMP membership will expire on ${expiryDate} (${daysRemaining} day${daysRemaining === 1 ? "" : "s"} remaining).\n\nPlease log in to the Member Portal and renew your membership to continue enjoying member benefits.`,
  })
}

export async function sendMembershipExpiryEmail({
  to,
  fullName,
  expiryDate,
}: {
  to: string
  fullName: string
  expiryDate: string
}) {
  await sendEmail({
    to,
    subject: "PECAMP membership expires today",
    body: `Dear ${fullName},\n\nYour PECAMP membership expires today, ${expiryDate}.\n\nPlease log in to the Member Portal and renew your membership to continue enjoying member benefits.`,
  })
}

export async function sendPaymentNotificationEmail({
  to,
  fullName,
  title,
  message,
}: {
  to: string
  fullName: string
  title: string
  message: string
}) {
  await sendEmail({
    to,
    subject: title,
    body: `Dear ${fullName},\n\n${message}`,
  })
}

export async function sendAdminMemberMessageEmail({
  to,
  fullName,
  subject,
  content,
}: {
  to: string
  fullName: string
  subject: string
  content: string
}) {
  const messagesUrl = `${getPublicAppUrl()}/member/messages`
  await sendEmail({
    to,
    subject: `PECAMP message: ${subject}`,
    body: `Dear ${fullName},\n\nPECAMP Admin sent you a message.\n\nSubject: ${subject}\n\n${content}\n\nYou can also read this message in the Member Portal.`,
    inviteUrl: messagesUrl,
    actionLabel: "Open messages",
  })
}

export async function sendImportantAnnouncementEmail({
  to,
  fullName,
  title,
  content,
  priority,
}: {
  to: string
  fullName: string
  title: string
  content: string
  priority: string
}) {
  const announcementUrl = `${getPublicAppUrl()}/member/announcements`
  const priorityLine =
    priority === "urgent" || priority === "important"
      ? `Priority: ${priority}\n\n`
      : ""
  await sendEmail({
    to,
    subject: `PECAMP announcement: ${title}`,
    body: `Dear ${fullName},\n\n${priorityLine}${title}\n\n${content}\n\nYou can read the full announcement in the Member Portal.`,
    inviteUrl: announcementUrl,
    actionLabel: "Read announcement",
  })
}
