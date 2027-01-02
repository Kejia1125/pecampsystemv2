import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MessageModel } from "@/lib/models/message"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import {
  ADMIN_DISPLAY_NAME,
  ADMIN_MESSAGE_ID,
  buildParticipantIdQuery,
  generateMessageId,
  matchesParticipantId,
  serializeMessage,
  enrichMessageSearchFields,
} from "@/lib/message-utils"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import {
  createAdminMessageNotification,
  createMemberNotification,
} from "@/lib/notification-utils"
import { hasFullMemberAccess } from "@/lib/member-access"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const ic = session.icPassport
    const [inboxDocs, sentDocs] = await Promise.all([
      MessageModel.find(buildParticipantIdQuery("toId", ic))
        .sort({ createdAt: -1 })
        .lean(),
      MessageModel.find(buildParticipantIdQuery("fromId", ic))
        .sort({ createdAt: -1 })
        .lean(),
    ])

    const memberIndex = await getMemberSearchIndex()
    const lookup = (icPassport?: string | null) =>
      lookupMemberSearchProfile(memberIndex, icPassport)

    return NextResponse.json({
      inbox: inboxDocs.map((doc) => enrichMessageSearchFields(serializeMessage(doc), lookup)),
      sent: sentDocs.map((doc) => enrichMessageSearchFields(serializeMessage(doc), lookup)),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load messages"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { toId, subject, content } = body as {
      toId?: string
      subject?: string
      content?: string
    }

    if (!toId?.trim() || !subject?.trim() || !content?.trim()) {
      return NextResponse.json(
        { error: "Recipient, subject, and message are required" },
        { status: 400 }
      )
    }

    await connectDB()

    const ic = normalizeIcPassport(session.icPassport)
    const sender = await MembershipApplicationModel.findOne({
      $or: [{ icPassport: session.icPassport }, { icPassport: ic }],
    })

    if (!sender) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    if (!hasFullMemberAccess(sender)) {
      return NextResponse.json(
        { error: "Only active members can send messages" },
        { status: 403 }
      )
    }

    const recipientId = toId.trim()
    if (matchesParticipantId(recipientId, sender.icPassport)) {
      return NextResponse.json(
        { error: "You cannot message yourself" },
        { status: 400 }
      )
    }

    let toRole: "member" | "admin" = "member"
    let toName = ""
    let storedToId = recipientId

    if (recipientId === ADMIN_MESSAGE_ID) {
      toRole = "admin"
      toName = ADMIN_DISPLAY_NAME
      storedToId = ADMIN_MESSAGE_ID
    } else {
      const normalizedRecipient = normalizeIcPassport(recipientId)
      const recipient = await MembershipApplicationModel.findOne({
        $or: [{ icPassport: recipientId }, { icPassport: normalizedRecipient }],
      })

      if (!recipient) {
        return NextResponse.json({ error: "Recipient not found" }, { status: 404 })
      }

      if (!hasFullMemberAccess(recipient)) {
        return NextResponse.json(
          { error: "Recipient is not an active member" },
          { status: 400 }
        )
      }

      toName = recipient.fullName
      storedToId = recipient.icPassport
    }

    const message = await MessageModel.create({
      messageId: generateMessageId(),
      fromRole: "member",
      fromId: sender.icPassport,
      fromName: sender.fullName,
      toRole,
      toId: storedToId,
      toName,
      subject: subject.trim(),
      content: content.trim(),
      read: false,
      starred: false,
    })

    after(() => {
      if (toRole === "member") {
        return createMemberNotification({
          icPassport: storedToId,
          type: "new_message",
          title: "New message",
          message: `${sender.fullName} sent you a message: ${subject.trim()}`,
          href: "/member/messages",
          referenceId: message.messageId,
        })
      }
      return createAdminMessageNotification({
        messageId: message.messageId,
        memberName: sender.fullName,
        subject: subject.trim(),
      })
    })

    return NextResponse.json(serializeMessage(message), { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send message"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
