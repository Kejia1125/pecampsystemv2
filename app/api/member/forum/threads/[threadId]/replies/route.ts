import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { getSession } from "@/lib/auth"
import { generateReplyId, serializeForumReply } from "@/lib/forum-utils"
import { requireFullMemberAccess } from "@/lib/member-access"
import { createAdminForumReplyNotification } from "@/lib/notification-utils"

type RouteContext = { params: Promise<{ threadId: string }> }

export async function POST(request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { threadId } = await context.params
    const body = await request.json()
    const { content, parentReplyId } = body

    if (!content?.trim()) {
      return NextResponse.json({ error: "Reply content is required" }, { status: 400 })
    }

    await connectDB()

    const thread = await ForumThreadModel.findOne({ threadId, status: { $ne: "hidden" } })
    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    if (thread.isLocked) {
      return NextResponse.json({ error: "This discussion is locked" }, { status: 403 })
    }

    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error
    const member = access.member

    let parentAuthorName: string | undefined
    if (parentReplyId) {
      const parent = await ForumReplyModel.findOne({ replyId: parentReplyId, threadId })
      if (!parent) {
        return NextResponse.json({ error: "The comment you replied to was not found" }, { status: 404 })
      }
      parentAuthorName = parent.authorName
    }

    const reply = await ForumReplyModel.create({
      replyId: generateReplyId(),
      threadId,
      content: content.trim(),
      authorIcPassport: member.icPassport,
      authorName: member.fullName,
      parentReplyId: parentReplyId || undefined,
    })

    await ForumThreadModel.updateOne({ threadId }, { $inc: { replyCount: 1 } })

    after(() =>
      createAdminForumReplyNotification({
        threadId,
        memberName: member.fullName,
        title: thread.title,
      })
    )

    return NextResponse.json(
      { ...serializeForumReply(reply), parentAuthorName },
      { status: 201 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to post reply"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
