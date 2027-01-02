import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { getSession } from "@/lib/auth"
import {
  serializeForumThread,
  serializeForumReply,
  forumLikeIdentifiers,
} from "@/lib/forum-utils"
import { normalizeIcPassport } from "@/lib/auth"
import { isWithinEditWindow } from "@/lib/edit-window"

type RouteContext = { params: Promise<{ threadId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { threadId } = await context.params
    await connectDB()

    const thread = await ForumThreadModel.findOneAndUpdate(
      { threadId, status: { $ne: "hidden" } },
      { $inc: { views: 1 } },
      { new: true }
    ).lean()

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    const replies = await ForumReplyModel.find({ threadId })
      .sort({ createdAt: 1 })
      .lean()

    const viewerIds = forumLikeIdentifiers(session.icPassport)

    return NextResponse.json(
      serializeForumThread(
        thread,
        replies.map((reply) => {
          const serialized = serializeForumReply(reply, viewerIds)
          const parent = replies.find((item) => item.replyId === reply.parentReplyId)
          return { ...serialized, parentAuthorName: parent?.authorName }
        }),
        viewerIds
      )
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { threadId } = await context.params
    const body = await request.json()
    const title = body.title?.toString().trim()
    const content = body.content?.toString().trim()
    if (!title || !content) {
      return NextResponse.json({ error: "Title and content are required" }, { status: 400 })
    }

    await connectDB()
    const thread = await ForumThreadModel.findOne({ threadId, status: { $ne: "hidden" } })
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    if (
      thread.authorIcPassport !== session.icPassport &&
      normalizeIcPassport(thread.authorIcPassport) !== normalizeIcPassport(session.icPassport)
    ) {
      return NextResponse.json({ error: "You can only edit your own topic" }, { status: 403 })
    }

    if (!isWithinEditWindow(thread.createdAt)) {
      return NextResponse.json(
        { error: "Topics can only be edited within 2 minutes" },
        { status: 403 }
      )
    }

    thread.title = title
    thread.content = content
    await thread.save()

    const replies = await ForumReplyModel.find({ threadId }).sort({ createdAt: 1 }).lean()
    const viewerIds = forumLikeIdentifiers(session.icPassport)
    return NextResponse.json(
      serializeForumThread(
        thread,
        replies.map((reply) => {
          const serialized = serializeForumReply(reply, viewerIds)
          const parent = replies.find((item) => item.replyId === reply.parentReplyId)
          return { ...serialized, parentAuthorName: parent?.authorName }
        }),
        viewerIds
      )
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to edit topic"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
