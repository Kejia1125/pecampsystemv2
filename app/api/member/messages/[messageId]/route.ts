import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MessageModel } from "@/lib/models/message"
import { getSession } from "@/lib/auth"
import { matchesParticipantId, serializeMessage } from "@/lib/message-utils"
import { isWithinEditWindow } from "@/lib/edit-window"

type RouteContext = { params: Promise<{ messageId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { messageId } = await context.params
    const body = await request.json()
    const { read, starred, content } = body as {
      read?: boolean
      starred?: boolean
      content?: string
    }

    await connectDB()

    const message = await MessageModel.findOne({ messageId })
    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 })
    }

    const isRecipient = matchesParticipantId(message.toId, session.icPassport)
    const isSender = matchesParticipantId(message.fromId, session.icPassport)
    if (!isRecipient && !isSender) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (content !== undefined) {
      if (!isSender) {
        return NextResponse.json({ error: "You can only edit your own message" }, { status: 403 })
      }
      if (!isWithinEditWindow(message.createdAt)) {
        return NextResponse.json(
          { error: "Messages can only be edited within 2 minutes" },
          { status: 403 }
        )
      }
      const nextContent = content.trim()
      if (!nextContent) {
        return NextResponse.json({ error: "Message content is required" }, { status: 400 })
      }
      message.content = nextContent
    }

    if (read !== undefined || starred !== undefined) {
      if (!isRecipient) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 })
      }
      if (read !== undefined) message.read = Boolean(read)
      if (starred !== undefined) message.starred = Boolean(starred)
    }

    await message.save()

    return NextResponse.json(serializeMessage(message))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update message"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
