import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumCategoryModel } from "@/lib/models/forum-category"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import type { ForumThreadStatus } from "@/lib/models/forum-thread"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  generateReplyId,
  serializeForumReply,
  serializeForumThread,
} from "@/lib/forum-utils"
import { ADMIN_DISPLAY_NAME, ADMIN_MESSAGE_ID } from "@/lib/message-utils"

type RouteContext = { params: Promise<{ threadId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { threadId } = await context.params
    await connectDB()

    const thread = await ForumThreadModel.findOne({ threadId }).lean()
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    const replies = await ForumReplyModel.find({ threadId })
      .sort({ createdAt: 1 })
      .lean()

    return NextResponse.json(
      serializeForumThread(
        thread,
        replies.map((reply) => serializeForumReply(reply))
      )
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { threadId } = await context.params
    const body = await request.json()
    const content = body.content?.toString() ?? ""

    if (!content.trim()) {
      return NextResponse.json({ error: "Reply content is required" }, { status: 400 })
    }

    await connectDB()

    const thread = await ForumThreadModel.findOne({ threadId })
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    const reply = await ForumReplyModel.create({
      replyId: generateReplyId(),
      threadId,
      content: content.trim(),
      authorIcPassport: ADMIN_MESSAGE_ID,
      authorName: ADMIN_DISPLAY_NAME,
    })

    await ForumThreadModel.updateOne({ threadId }, { $inc: { replyCount: 1 } })

    return NextResponse.json(serializeForumReply(reply), { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to post reply"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { threadId } = await context.params
    const body = await request.json()
    const { isPinned, isLocked, status } = body as {
      isPinned?: boolean
      isLocked?: boolean
      status?: ForumThreadStatus
    }

    await connectDB()

    const thread = await ForumThreadModel.findOne({ threadId })
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    if (typeof isPinned === "boolean") thread.isPinned = isPinned
    if (typeof isLocked === "boolean") thread.isLocked = isLocked
    if (status && ["active", "hidden", "flagged"].includes(status)) {
      thread.status = status
    }

    await thread.save()

    return NextResponse.json({
      id: thread.threadId,
      isPinned: thread.isPinned,
      isLocked: thread.isLocked,
      status: thread.status,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { threadId } = await context.params
    await connectDB()

    const thread = await ForumThreadModel.findOne({ threadId })
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    await Promise.all([
      ForumReplyModel.deleteMany({ threadId }),
      ForumThreadModel.deleteOne({ threadId }),
      ForumCategoryModel.updateOne(
        { categoryId: thread.categoryId },
        { $inc: { postCount: -1 } }
      ),
    ])

    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
