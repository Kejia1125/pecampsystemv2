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
        replies.map((reply) => serializeForumReply(reply, viewerIds)),
        viewerIds
      )
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
