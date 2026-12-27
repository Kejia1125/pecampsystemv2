import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { getSession } from "@/lib/auth"
import { requireFullMemberAccess } from "@/lib/member-access"
import { toggleForumLike } from "@/lib/forum-utils"

type RouteContext = { params: Promise<{ threadId: string }> }

export async function POST(_request: Request, context: RouteContext) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { threadId } = await context.params
    const access = await requireFullMemberAccess()
    if ("error" in access) return access.error

    await connectDB()

    const thread = await ForumThreadModel.findOne({ threadId, status: { $ne: "hidden" } })

    if (!thread) {
      return NextResponse.json({ error: "Thread not found" }, { status: 404 })
    }

    const next = toggleForumLike(thread.likedBy, thread.likes, session.icPassport)
    thread.likedBy = next.likedBy
    thread.likes = next.likes
    await thread.save()

    return NextResponse.json({ likes: thread.likes, liked: next.liked })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to like thread"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
