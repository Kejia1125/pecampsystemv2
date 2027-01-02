import type { ForumCategory, ForumPost, ForumReply } from "@/lib/types"
import type { ForumCategoryDocument } from "@/lib/models/forum-category"
import type { ForumThreadDocument } from "@/lib/models/forum-thread"
import type { ForumReplyDocument } from "@/lib/models/forum-reply"
import { normalizeIcPassport } from "@/lib/auth"

export function forumLikeIdentifiers(icPassport: string) {
  return [...new Set([icPassport, normalizeIcPassport(icPassport)].filter(Boolean))]
}

export function hasForumLike(likedBy: string[] | undefined, identifiers: string[]) {
  if (!identifiers.length) return false
  const normalized = new Set(identifiers.map((id) => normalizeIcPassport(id)))
  return (likedBy ?? []).some(
    (id) => identifiers.includes(id) || normalized.has(normalizeIcPassport(id))
  )
}

export function toggleForumLike(
  likedBy: string[] | undefined,
  likes: number,
  icPassport: string
) {
  const identifiers = forumLikeIdentifiers(icPassport)
  const current = likedBy ?? []
  if (hasForumLike(current, identifiers)) {
    return {
      liked: false,
      likes: Math.max(0, likes - 1),
      likedBy: current.filter(
        (id) => !identifiers.includes(id) && !identifiers.includes(normalizeIcPassport(id))
      ),
    }
  }

  return {
    liked: true,
    likes: likes + 1,
    likedBy: [...current, icPassport],
  }
}

export function generateCategoryId() {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `FC-${random}`
}

export function generateThreadId() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, "")
  const random = Math.random().toString(36).slice(2, 8).toUpperCase()
  return `FT-${date}-${random}`
}

export function generateReplyId() {
  const random = Math.random().toString(36).slice(2, 10)
  return `FR-${random}`
}

export function serializeForumCategory(doc: ForumCategoryDocument): ForumCategory {
  return {
    id: doc.categoryId,
    name: doc.name,
    description: doc.description,
    postCount: doc.postCount,
    icon: doc.icon,
  }
}

export function serializeForumReply(
  doc: ForumReplyDocument & { createdAt?: Date },
  viewerIds: string[] = []
): ForumReply {
  const createdAt =
    doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt ?? new Date())

  return {
    id: doc.replyId,
    content: doc.content,
    authorId: doc.authorIcPassport,
    authorName: doc.authorName,
    date: createdAt,
    likes: doc.likes ?? 0,
    liked: hasForumLike(doc.likedBy, viewerIds),
    parentReplyId: doc.parentReplyId,
  }
}

export function serializeForumThread(
  doc: ForumThreadDocument & { createdAt?: Date },
  replies: ForumReply[] = [],
  viewerIds: string[] = []
): ForumPost {
  const createdAt =
    doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt ?? new Date())

  return {
    id: doc.threadId,
    title: doc.title,
    content: doc.content,
    authorId: doc.authorIcPassport,
    authorName: doc.authorName,
    authorIcPassport: doc.authorIcPassport,
    date: createdAt,
    categoryId: doc.categoryId,
    categoryName: doc.categoryName,
    replies,
    likes: doc.likes ?? 0,
    liked: hasForumLike(doc.likedBy, viewerIds),
    views: doc.views,
    isPinned: doc.isPinned,
    isLocked: doc.isLocked,
    status: doc.status,
  }
}
