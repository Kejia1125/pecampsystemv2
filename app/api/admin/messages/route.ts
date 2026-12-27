import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MessageModel } from "@/lib/models/message"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import type { AnnouncementTarget } from "@/lib/types"
import {
  ADMIN_DISPLAY_NAME,
  ADMIN_MESSAGE_ID,
  filterMembersByTarget,
  generateMessageId,
  serializeMessage,
  enrichMessageSearchFields,
} from "@/lib/message-utils"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import { createMemberNotification } from "@/lib/notification-utils"
import { sendAdminMemberMessageEmail, trySendEmail } from "@/lib/email"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const [inboxDocs, sentDocs] = await Promise.all([
      MessageModel.find({ toId: ADMIN_MESSAGE_ID })
        .sort({ createdAt: -1 })
        .lean(),
      MessageModel.find({ fromRole: "admin" })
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
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const { target, toId, subject, content, sendMessage, sendEmail } = body as {
      target?: AnnouncementTarget
      toId?: string
      subject?: string
      content?: string
      sendMessage?: boolean
      sendEmail?: boolean
    }

    if (!subject?.trim() || !content?.trim()) {
      return NextResponse.json(
        { error: "Subject and message are required" },
        { status: 400 }
      )
    }

    const shouldSendMessage = sendMessage !== false
    const shouldSendEmail = Boolean(sendEmail)

    if (!shouldSendMessage && !shouldSendEmail) {
      return NextResponse.json(
        { error: "Choose to send a system message, an email, or both" },
        { status: 400 }
      )
    }

    await connectDB()

    const allMembers = await MembershipApplicationModel.find()
      .select(
        "icPassport fullName email approvalStatus membershipType approvalDate applicationDate accountActive"
      )
      .lean()

    let recipients = filterMembersByTarget(allMembers, target ?? "all")

    if (toId?.trim()) {
      const member = allMembers.find((m) => m.icPassport === toId.trim())
      if (!member || member.approvalStatus !== "approved") {
        return NextResponse.json({ error: "Member not found" }, { status: 404 })
      }
      recipients = [member]
    }

    if (recipients.length === 0) {
      return NextResponse.json(
        { error: "No recipients match the selected group" },
        { status: 400 }
      )
    }

    const createdMessages = []
    let emailedCount = 0

    for (const recipient of recipients) {
      if (shouldSendMessage) {
        const message = await MessageModel.create({
          messageId: generateMessageId(),
          fromRole: "admin",
          fromId: ADMIN_MESSAGE_ID,
          fromName: ADMIN_DISPLAY_NAME,
          toRole: "member",
          toId: recipient.icPassport,
          toName: recipient.fullName,
          subject: subject.trim(),
          content: content.trim(),
          read: false,
          starred: false,
        })

        await createMemberNotification({
          icPassport: recipient.icPassport,
          type: "new_message",
          title: "New message from admin",
          message: subject.trim(),
          href: "/member/messages",
          referenceId: message.messageId,
        })

        createdMessages.push(serializeMessage(message))
      }

      if (shouldSendEmail && recipient.email?.trim()) {
        const delivered = await trySendEmail(
          () =>
            sendAdminMemberMessageEmail({
              to: recipient.email,
              fullName: recipient.fullName,
              subject: subject.trim(),
              content: content.trim(),
            }),
          `member message email to ${recipient.email}`
        )
        if (delivered) emailedCount += 1
      }
    }

    if (!shouldSendMessage && emailedCount === 0) {
      return NextResponse.json(
        { error: "Failed to send email to the selected recipients" },
        { status: 500 }
      )
    }

    return NextResponse.json(
      {
        count: shouldSendMessage ? createdMessages.length : emailedCount,
        messageCount: createdMessages.length,
        emailedCount,
        messages: createdMessages,
      },
      { status: 201 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to send message"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
