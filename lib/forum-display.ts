import type { ForumPost, ForumReply } from "@/lib/types"
import { formatIsoDate } from "@/lib/date-format"

export function formatForumTime(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffHours < 1) return "Just now"
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return formatIsoDate(date)
}

export function getForumLastActivity(post: ForumPost) {
  const replies = post.replies ?? []
  const lastReply = replies[replies.length - 1]
  return {
    date: lastReply?.date ?? post.date,
    authorName: lastReply?.authorName ?? post.authorName,
  }
}

export function orderForumReplies(replies: ForumReply[]) {
  const ids = new Set(replies.map((reply) => reply.id))
  const children = new Map<string, ForumReply[]>()
  const roots: ForumReply[] = []

  for (const reply of replies) {
    if (reply.parentReplyId && ids.has(reply.parentReplyId)) {
      const list = children.get(reply.parentReplyId) ?? []
      list.push(reply)
      children.set(reply.parentReplyId, list)
    } else {
      roots.push(reply)
    }
  }

  const ordered: Array<ForumReply & { depth: number }> = []
  const walk = (items: ForumReply[], depth: number) => {
    for (const item of items) {
      ordered.push({ ...item, depth })
      walk(children.get(item.id) ?? [], depth + 1)
    }
  }
  walk(roots, 0)
  return ordered
}

export function getForumInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}
