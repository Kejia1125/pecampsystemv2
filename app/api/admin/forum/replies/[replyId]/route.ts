import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { denyUnlessAdmin } from "@/lib/admin-auth"

type RouteContext = { params: Promise<{ replyId: string }> }

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { replyId } = await context.params
    await connectDB()

    const reply = await ForumReplyModel.findOne({ replyId })
    if (!reply) {
      return NextResponse.json({ error: "Reply not found" }, { status: 404 })
    }

    await ForumReplyModel.deleteOne({ replyId })
    await ForumThreadModel.updateOne(
      { threadId: reply.threadId, replyCount: { $gt: 0 } },
      { $inc: { replyCount: -1 } }
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete reply"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
