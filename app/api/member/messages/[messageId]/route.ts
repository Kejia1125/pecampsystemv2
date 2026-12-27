import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MessageModel } from "@/lib/models/message"
import { getSession } from "@/lib/auth"
import { matchesParticipantId, serializeMessage } from "@/lib/message-utils"

type RouteContext = { params: Promise<{ messageId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { messageId } = await context.params
    const body = await request.json()
    const { read, starred } = body as { read?: boolean; starred?: boolean }

    await connectDB()

    const message = await MessageModel.findOne({ messageId })
    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 })
    }

    if (!matchesParticipantId(message.toId, session.icPassport)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    if (read !== undefined) message.read = Boolean(read)
    if (starred !== undefined) message.starred = Boolean(starred)

    await message.save()

    return NextResponse.json(serializeMessage(message))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update message"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
