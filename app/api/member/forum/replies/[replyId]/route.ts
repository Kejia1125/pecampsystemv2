import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { serializeForumReply, forumLikeIdentifiers } from "@/lib/forum-utils"
import { isWithinEditWindow } from "@/lib/edit-window"

type RouteContext = { params: Promise<{ replyId: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { replyId } = await context.params
    const body = await request.json()
    const content = body.content?.toString().trim() ?? ""
    if (!content) {
      return NextResponse.json({ error: "Reply content is required" }, { status: 400 })
    }

    await connectDB()
    const reply = await ForumReplyModel.findOne({ replyId })
    if (!reply) {
      return NextResponse.json({ error: "Reply not found" }, { status: 404 })
    }

    const authorIds = [session.icPassport, normalizeIcPassport(session.icPassport)]
    if (!authorIds.includes(reply.authorIcPassport) && normalizeIcPassport(reply.authorIcPassport) !== normalizeIcPassport(session.icPassport)) {
      return NextResponse.json({ error: "You can only edit your own reply" }, { status: 403 })
    }

    if (!isWithinEditWindow(reply.createdAt)) {
      return NextResponse.json(
        { error: "Replies can only be edited within 2 minutes" },
        { status: 403 }
      )
    }

    reply.content = content
    await reply.save()

    return NextResponse.json(
      serializeForumReply(reply, forumLikeIdentifiers(session.icPassport))
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to edit reply"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
