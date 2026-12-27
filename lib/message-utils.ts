import type { Message } from "@/lib/types"
import type { MemberSearchProfile } from "@/lib/member-search-index"
import type { AnnouncementTarget } from "@/lib/types"
import type { MessageDocument } from "@/lib/models/message"
import { normalizeIcPassport } from "@/lib/auth"
import { hasFullMemberAccess } from "@/lib/member-access"
import type { RegistrationMembershipType } from "@/lib/membership-config"

export const ADMIN_MESSAGE_ID = "admin"
export const ADMIN_DISPLAY_NAME = "PECAMP Admin"

export function generateMessageId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `MSG-${date}-${random}`
}

export function serializeMessage(
  doc: MessageDocument & { createdAt?: Date }
): Message {
  const createdAt =
    doc.createdAt instanceof Date ? doc.createdAt.toISOString() : new Date().toISOString()

  return {
    id: doc.messageId,
    from: doc.fromId,
    fromName: doc.fromName,
    fromAvatar:
      doc.fromRole === "admin"
        ? undefined
        : `https://avatar.vercel.sh/${encodeURIComponent(doc.fromName)}`,
    to: doc.toId,
    toName: doc.toName,
    subject: doc.subject,
    content: doc.content,
    date: createdAt,
    read: doc.read,
    starred: doc.starred,
  }
}

export function enrichMessageSearchFields(
  message: Message,
  lookup: (icPassport?: string | null) => MemberSearchProfile | undefined
): Message {
  const fromProfile = lookup(message.from)
  const toProfile = lookup(message.to)

  return {
    ...message,
    fromIcPassport: fromProfile?.icPassport ?? (message.from === "admin" ? undefined : message.from),
    fromInstitution: fromProfile?.institution ?? "",
    fromMembershipNumber: fromProfile?.certificateNumber ?? null,
    fromApplicationId: fromProfile?.applicationId ?? "",
    toIcPassport: toProfile?.icPassport ?? (message.to === "admin" ? undefined : message.to),
    toInstitution: toProfile?.institution ?? "",
    toMembershipNumber: toProfile?.certificateNumber ?? null,
    toApplicationId: toProfile?.applicationId ?? "",
  }
}

export function buildParticipantIdQuery(field: "fromId" | "toId", icPassport: string) {
  const normalized = normalizeIcPassport(icPassport)
  return {
    [field]: { $in: [icPassport, normalized] },
  }
}

type MemberRecipient = {
  icPassport: string
  fullName: string
  approvalStatus?: string
  membershipType?: RegistrationMembershipType
  approvalDate?: Date | string | null
  applicationDate?: Date | string | null
  accountActive?: boolean
}

export function filterMembersByTarget(
  members: MemberRecipient[],
  target: AnnouncementTarget
) {
  switch (target) {
    case "all":
      return members.filter((m) => m.approvalStatus === "approved")
    case "active":
      return members.filter(
        (m) =>
          m.approvalStatus &&
          m.membershipType &&
          hasFullMemberAccess({
            approvalStatus: m.approvalStatus,
            membershipType: m.membershipType,
            approvalDate: m.approvalDate,
            applicationDate: m.applicationDate,
            accountActive: m.accountActive,
          })
      )
    case "pending":
      return members.filter((m) => m.approvalStatus === "pending")
    case "volunteers":
    case "speakers":
      return members.filter(
        (m) =>
          m.approvalStatus &&
          m.membershipType &&
          hasFullMemberAccess({
            approvalStatus: m.approvalStatus,
            membershipType: m.membershipType,
            approvalDate: m.approvalDate,
            applicationDate: m.applicationDate,
            accountActive: m.accountActive,
          })
      )
    default:
      return members
  }
}

export function matchesParticipantId(storedId: string, icPassport: string) {
  const normalized = normalizeIcPassport(icPassport)
  return storedId === icPassport || storedId === normalized
}
