import type { ForumPost } from "@/lib/types"

export function formatForumTime(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffHours < 1) return "Just now"
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

export function getForumLastActivity(post: ForumPost) {
  const replies = post.replies ?? []
  const lastReply = replies[replies.length - 1]
  return {
    date: lastReply?.date ?? post.date,
    authorName: lastReply?.authorName ?? post.authorName,
  }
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
