import type { PortalNotification } from "@/lib/types"
import type { AdminNotificationDocument } from "@/lib/models/admin-notification"
import type { MemberNotificationDocument } from "@/lib/models/member-notification"
import { connectDB } from "@/lib/mongodb"
import { MemberNotificationModel } from "@/lib/models/member-notification"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import type { MemberNotificationType } from "@/lib/models/member-notification"

export function generateNotificationId() {
  const random = Math.random().toString(36).slice(2, 10).toUpperCase()
  return `NTF-${random}`
}

function getAdminNotificationHref(
  type: AdminNotificationDocument["type"],
  applicationId: string
) {
  switch (type) {
    case "renewal_request":
      return "/admin/payments"
    case "event_application":
    case "event_registration":
      return "/admin/events"
    case "organisation_review":
      return "/admin/members?tab=organisations"
    case "new_message":
      return "/admin/communication?tab=messages"
    case "forum_post":
    case "forum_reply":
      return "/admin/communication?tab=forums"
    case "new_application":
    default:
      return "/admin/members"
  }
}

function getAdminNotificationTitle(type: AdminNotificationDocument["type"]) {
  switch (type) {
    case "renewal_request":
      return "Renewal request"
    case "event_application":
      return "Event application"
    case "organisation_review":
      return "Organisation review"
    case "new_message":
      return "New message"
    case "forum_post":
      return "Forum discussion"
    case "new_application":
    default:
      return "New application"
  }
}

export function serializeAdminNotification(
  doc: AdminNotificationDocument & { _id?: { toString(): string }; createdAt?: Date }
): PortalNotification {
  const createdAt =
    doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString()

  return {
    id: doc._id?.toString() ?? doc.applicationId,
    type: doc.type,
    title: getAdminNotificationTitle(doc.type),
    message: doc.message,
    href: getAdminNotificationHref(doc.type, doc.applicationId),
    read: doc.read,
    createdAt,
  }
}

export function serializeMemberNotification(
  doc: MemberNotificationDocument & { createdAt?: Date }
): PortalNotification {
  const createdAt =
    doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString()

  return {
    id: doc.notificationId,
    type: doc.type,
    title: doc.title,
    message: doc.message,
    href: doc.href,
    read: doc.read,
    createdAt,
  }
}

export async function createMemberNotification(params: {
  icPassport: string
  type: MemberNotificationType
  title: string
  message: string
  href?: string
  referenceId?: string
}) {
  await connectDB()
  await MemberNotificationModel.create({
    notificationId: generateNotificationId(),
    icPassport: params.icPassport,
    type: params.type,
    title: params.title,
    message: params.message,
    href: params.href,
    referenceId: params.referenceId,
    read: false,
  })
}

export async function createAdminNotification(params: {
  type: AdminNotificationDocument["type"]
  applicationId: string
  memberName: string
  message: string
  emailSubject: string
  emailMessage: string
  reviewPath: string
}) {
  await connectDB()
  await AdminNotificationModel.create({
    type: params.type,
    applicationId: params.applicationId,
    memberName: params.memberName,
    message: params.message,
    read: false,
  })

  const { notifyAdminsPendingReview, trySendEmail } = await import("@/lib/email")
  await trySendEmail(
    () =>
      notifyAdminsPendingReview({
        subject: params.emailSubject,
        message: params.emailMessage,
        reviewPath: params.reviewPath,
      }),
    `admin ${params.type} notice for ${params.applicationId}`
  )
}

export async function createAdminMessageNotification(params: {
  messageId: string
  memberName: string
  subject: string
}) {
  await createAdminNotification({
    type: "new_message",
    applicationId: params.messageId,
    memberName: params.memberName,
    message: `${params.memberName} sent a message: ${params.subject}`,
    emailSubject: "New Member Message Requires Attention",
    emailMessage: `${params.memberName} sent a message to PECAMP Admin.\n\nSubject: ${params.subject}`,
    reviewPath: "/admin/communication?tab=messages",
  })
}

export async function createAdminForumPostNotification(params: {
  threadId: string
  memberName: string
  title: string
}) {
  await createAdminNotification({
    type: "forum_post",
    applicationId: params.threadId,
    memberName: params.memberName,
    message: `${params.memberName} posted a discussion: ${params.title}`,
    emailSubject: "New Forum Discussion Posted",
    emailMessage: `${params.memberName} posted a new discussion titled "${params.title}". Please review it in the admin portal.`,
    reviewPath: "/admin/communication?tab=forums",
  })
}

export async function createAdminEventApplicationNotification(params: {
  applicationId: string
  memberName: string
  message: string
}) {
  await createAdminNotification({
    type: "event_application",
    applicationId: params.applicationId,
    memberName: params.memberName,
    message: params.message,
    emailSubject: "Event Application Pending Approval",
    emailMessage: `${params.memberName} submitted an application (${params.applicationId}) that is pending approval.\n\n${params.message}`,
    reviewPath: "/admin/events",
  })
}

export async function createAdminEventRegistrationNotification(params: {
  eventId: string
  memberName: string
  eventTitle: string
  cancelled?: boolean
}) {
  const action = params.cancelled ? "cancelled registration for" : "registered for"
  await createAdminNotification({
    type: "event_registration",
    applicationId: params.eventId,
    memberName: params.memberName,
    message: `${params.memberName} ${action} "${params.eventTitle}".`,
    emailSubject: params.cancelled
      ? "Event Registration Cancelled"
      : "New Event Registration",
    emailMessage: `${params.memberName} ${action} "${params.eventTitle}".`,
    reviewPath: "/admin/events",
  })
}

export async function createAdminForumReplyNotification(params: {
  threadId: string
  memberName: string
  title: string
}) {
  await createAdminNotification({
    type: "forum_reply",
    applicationId: params.threadId,
    memberName: params.memberName,
    message: `${params.memberName} replied to "${params.title}".`,
    emailSubject: "New Forum Reply Posted",
    emailMessage: `${params.memberName} replied to the discussion "${params.title}". Please review it in the admin portal.`,
    reviewPath: "/admin/communication?tab=forums",
  })
}