import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumCategoryModel } from "@/lib/models/forum-category"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { getSession } from "@/lib/auth"
import {
  generateThreadId,
  serializeForumThread,
  serializeForumReply,
  forumLikeIdentifiers,
} from "@/lib/forum-utils"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import { requireFullMemberAccess } from "@/lib/member-access"
import { createAdminForumPostNotification } from "@/lib/notification-utils"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const threads = await ForumThreadModel.find({ status: { $ne: "hidden" } })
      .sort({ isPinned: -1, createdAt: -1 })
      .lean()

    const threadIds = threads.map((t) => t.threadId)
    const replies = await ForumReplyModel.find({ threadId: { $in: threadIds } })
      .sort({ createdAt: 1 })
      .lean()

    const repliesByThread = new Map<string, ReturnType<typeof serializeForumReply>[]>()
    for (const reply of replies) {
      const list = repliesByThread.get(reply.threadId) ?? []
      const parent = replies.find((item) => item.replyId === reply.parentReplyId)
      list.push({
        ...serializeForumReply(reply),
        parentAuthorName: parent?.authorName,
      })
      repliesByThread.set(reply.threadId, list)
    }

    const memberIndex = await getMemberSearchIndex()

    return NextResponse.json({
      threads: threads.map((thread) => {
        const serialized = serializeForumThread(
          thread,
          repliesByThread.get(thread.threadId) ?? []
        )
        const profile = lookupMemberSearchProfile(memberIndex, thread.authorIcPassport)
        return {
          ...serialized,
          authorInstitution: profile?.institution ?? "",
          authorMembershipNumber: profile?.certificateNumber ?? null,
          authorApplicationId: profile?.applicationId ?? "",
        }
      }),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load forum threads"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const { title, content, categoryId } = body

    if (!title?.trim() || !content?.trim() || !categoryId) {
      return NextResponse.json(
        { error: "Title, content, and category are required" },
        { status: 400 }
      )
    }

    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error
    const member = access.member

    const category = await ForumCategoryModel.findOne({ categoryId, isActive: true })
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 })
    }

    const thread = await ForumThreadModel.create({
      threadId: generateThreadId(),
      categoryId: category.categoryId,
      categoryName: category.name,
      title: title.trim(),
      content: content.trim(),
      authorIcPassport: member.icPassport,
      authorName: member.fullName,
    })

    await ForumCategoryModel.updateOne(
      { categoryId: category.categoryId },
      { $inc: { postCount: 1 } }
    )

    after(() =>
      createAdminForumPostNotification({
        threadId: thread.threadId,
        memberName: member.fullName,
        title: thread.title,
      })
    )

    return NextResponse.json(serializeForumThread(thread, []), { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
