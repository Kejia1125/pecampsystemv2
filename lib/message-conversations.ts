import type { Message } from "@/lib/types"

export const ADMIN_CONVERSATION_ID = "admin"

export type MessageConversation = {
  conversationId: string
  topicSubject: string
  partnerId: string
  partnerName: string
  partnerIcPassport?: string
  partnerInstitution?: string
  partnerMembershipNumber?: string | null
  messages: Message[]
  lastMessage: Message
  unreadCount: number
}

export function normalizeTopicSubject(subject: string) {
  return subject.trim().replace(/^(re:\s*)+/i, "").trim() || "Message"
}

export function conversationKey(partnerId: string, subject: string) {
  return `${normalizeParticipantId(partnerId)}::${normalizeTopicSubject(subject).toLowerCase()}`
}

export function normalizeParticipantId(id: string) {
  if (id === ADMIN_CONVERSATION_ID) return ADMIN_CONVERSATION_ID
  return id.replace(/[\s-]/g, "").trim()
}

export function isSentByCurrentUser(message: Message, currentUserId: string) {
  return normalizeParticipantId(message.from) === normalizeParticipantId(currentUserId)
}

export function getConversationPartner(message: Message, currentUserId: string) {
  const sent = isSentByCurrentUser(message, currentUserId)
  return {
    id: sent ? message.to : message.from,
    name: sent ? message.toName : message.fromName,
    icPassport: sent ? message.toIcPassport : message.fromIcPassport,
    institution: sent ? message.toInstitution : message.fromInstitution,
    membershipNumber: sent ? message.toMembershipNumber : message.fromMembershipNumber,
  }
}

export function mergeMessageRecords(inbox: Message[], sent: Message[]) {
  const records = new Map<string, Message>()
  for (const message of [...inbox, ...sent]) {
    records.set(message.id, message)
  }
  return Array.from(records.values())
}

export function buildMessageConversations(
  messages: Message[],
  currentUserId: string
): MessageConversation[] {
  const grouped = new Map<string, MessageConversation>()

  for (const message of messages) {
    const partner = getConversationPartner(message, currentUserId)
    const topicSubject = normalizeTopicSubject(message.subject)
    const key = conversationKey(partner.id, topicSubject)
    const existing = grouped.get(key)

    if (!existing) {
      grouped.set(key, {
        conversationId: key,
        topicSubject,
        partnerId: partner.id,
        partnerName: partner.name,
        partnerIcPassport: partner.icPassport,
        partnerInstitution: partner.institution,
        partnerMembershipNumber: partner.membershipNumber,
        messages: [message],
        lastMessage: message,
        unreadCount: 0,
      })
      continue
    }

    existing.messages.push(message)
    if (!existing.partnerName && partner.name) existing.partnerName = partner.name
    if (!existing.partnerIcPassport && partner.icPassport) {
      existing.partnerIcPassport = partner.icPassport
    }
    if (!existing.partnerInstitution && partner.institution) {
      existing.partnerInstitution = partner.institution
    }
    if (!existing.partnerMembershipNumber && partner.membershipNumber) {
      existing.partnerMembershipNumber = partner.membershipNumber
    }
  }

  return Array.from(grouped.values())
    .map((conversation) => {
      const messages = [...conversation.messages].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
      )
      const lastMessage = messages[messages.length - 1]
      const unreadCount = messages.filter(
        (message) =>
          !isSentByCurrentUser(message, currentUserId) && !message.read
      ).length

      return {
        ...conversation,
        messages,
        lastMessage,
        unreadCount,
      }
    })
    .sort(
      (a, b) =>
        new Date(b.lastMessage.date).getTime() - new Date(a.lastMessage.date).getTime()
    )
}

export function conversationMatchesSearch(
  conversation: MessageConversation,
  query: string,
  extraFields: Array<string | null | undefined> = []
) {
  const needle = query.trim().toLowerCase()
  if (!needle) return true

  const haystack = [
    conversation.partnerName,
    conversation.partnerIcPassport,
    conversation.partnerInstitution,
    conversation.partnerMembershipNumber,
    ...extraFields,
    ...conversation.messages.flatMap((message) => [
      message.subject,
      message.content,
      message.fromName,
      message.toName,
    ]),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()

  return haystack.includes(needle)
}

export function replySubject(subject: string) {
  return normalizeTopicSubject(subject)
}
