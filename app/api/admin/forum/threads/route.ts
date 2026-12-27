import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { serializeForumThread, serializeForumReply } from "@/lib/forum-utils"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import { denyUnlessAdmin } from "@/lib/admin-auth"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const threads = await ForumThreadModel.find()
      .sort({ isPinned: -1, createdAt: -1 })
      .lean()

    const threadIds = threads.map((t) => t.threadId)
    const replies = await ForumReplyModel.find({ threadId: { $in: threadIds } })
      .sort({ createdAt: 1 })
      .lean()

    const repliesByThread = new Map<string, ReturnType<typeof serializeForumReply>[]>()
    for (const reply of replies) {
      const list = repliesByThread.get(reply.threadId) ?? []
      list.push(serializeForumReply(reply))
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
