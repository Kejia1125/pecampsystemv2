import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { getSession } from "@/lib/auth"
import { requireFullMemberAccess } from "@/lib/member-access"
import { toggleForumLike } from "@/lib/forum-utils"

type RouteContext = { params: Promise<{ replyId: string }> }

export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { replyId } = await context.params
    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error

    await connectDB()

    const reply = await ForumReplyModel.findOne({ replyId })
    if (!reply) {
      return NextResponse.json({ error: "Reply not found" }, { status: 404 })
    }

    const thread = await ForumThreadModel.findOne({
      threadId: reply.threadId,
      status: { $ne: "hidden" },
    })
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    const next = toggleForumLike(reply.likedBy, reply.likes, session.icPassport)
    reply.likedBy = next.likedBy
    reply.likes = next.likes
    await reply.save()

    return NextResponse.json({ likes: reply.likes, liked: next.liked })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to like reply"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
