"use client"

import { useEffect, useState } from "react"
import { ForumCategory, ForumPost } from "@/lib/types"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import {
  MessageSquare,
  ThumbsUp,
  Eye,
  Plus,
  Clock,
  TrendingUp,
  Lock,
  Pin,
  ArrowLeft,
} from "lucide-react"
import { toast } from "sonner"
import { SearchBar } from "@/components/search-bar"
import { PortalPageHeader } from "@/components/portal-page-header"
import { matchesSearchQuery } from "@/lib/member-search"
import { useMemberProfile } from "@/components/member-profile-provider"
import {
  formatForumTime,
  getForumInitials,
  getForumLastActivity,
  orderForumReplies,
} from "@/lib/forum-display"
import { cn } from "@/lib/utils"
import { LIVE_UPDATE_INTERVAL_MS } from "@/lib/session-timeout"
import { isWithinEditWindow } from "@/lib/edit-window"
import Link from "next/link"

export default function MemberForumsPage() {
  const { profile } = useMemberProfile()
  const hasFullAccess = profile?.hasFullAccess !== false
  const [posts, setPosts] = useState<ForumPost[]>([])
  const [categories, setCategories] = useState<ForumCategory[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [sortMode, setSortMode] = useState<"latest" | "top">("latest")
  const [selectedPost, setSelectedPost] = useState<ForumPost | null>(null)
  const [isNewPostOpen, setIsNewPostOpen] = useState(false)
  const [newPost, setNewPost] = useState({ title: "", content: "", categoryId: "" })
  const [newReply, setNewReply] = useState("")
  const [replyTo, setReplyTo] = useState<{ id: string; authorName: string } | null>(null)
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null)
  const [editingReplyContent, setEditingReplyContent] = useState("")
  const [editingTopic, setEditingTopic] = useState(false)
  const [topicDraft, setTopicDraft] = useState({ title: "", content: "" })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const loadForumData = async (showError = false) => {
    try {
      const [categoriesRes, threadsRes] = await Promise.all([
        fetch("/api/member/forum/categories"),
        fetch("/api/member/forum/threads"),
      ])
      const categoriesData = await categoriesRes.json()
      const threadsData = await threadsRes.json()

      if (!categoriesRes.ok) throw new Error(categoriesData.error ?? "Failed to load categories")
      if (!threadsRes.ok) throw new Error(threadsData.error ?? "Failed to load discussions")

      setCategories(categoriesData.categories)
      setPosts(threadsData.threads)
      setSelectedPost((current) => {
        if (!current) return current
        return (
          (threadsData.threads as ForumPost[]).find((post) => post.id === current.id) ??
          current
        )
      })
    } catch (err) {
      if (showError) {
        toast.error(err instanceof Error ? err.message : "Failed to load forums")
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadForumData(true)
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadForumData(false)
      }
    }, LIVE_UPDATE_INTERVAL_MS)
    const refreshOnFocus = () => {
      void loadForumData(false)
    }
    window.addEventListener("focus", refreshOnFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener("focus", refreshOnFocus)
    }
  }, [])

  const isNewPostComplete = Boolean(
    newPost.title.trim() && newPost.content.trim() && newPost.categoryId
  )

  const filteredPosts = posts.filter((post) => {
    const matchesSearch = matchesSearchQuery(searchTerm, [
      post.title,
      post.content,
      post.authorName,
      post.categoryName,
    ])
    const matchesCategory =
      categoryFilter === "all" || post.categoryId === categoryFilter
    return matchesSearch && matchesCategory
  })

  const sortedPosts = [...filteredPosts].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    if (sortMode === "top") {
      const scoreA = a.likes + a.views + (a.replies?.length ?? 0)
      const scoreB = b.likes + b.views + (b.replies?.length ?? 0)
      if (scoreA !== scoreB) return scoreB - scoreA
    }
    return (
      new Date(getForumLastActivity(b).date).getTime() -
      new Date(getForumLastActivity(a).date).getTime()
    )
  })

  const handleCreatePost = async () => {
    if (!isNewPostComplete) return
    const payload = {
      title: newPost.title.trim(),
      content: newPost.content.trim(),
      categoryId: newPost.categoryId,
    }
    const category = categories.find((item) => item.id === payload.categoryId)
    const tempId = `temp-${Date.now()}`
    const optimisticPost: ForumPost = {
      id: tempId,
      title: payload.title,
      content: payload.content,
      authorId: profile?.icPassport ?? "",
      authorName: profile?.fullName ?? "You",
      date: new Date().toISOString(),
      categoryId: payload.categoryId,
      categoryName: category?.name ?? "",
      replies: [],
      likes: 0,
      liked: false,
      views: 0,
      isPinned: false,
      isLocked: false,
      status: "active",
    }
    const previousPosts = posts
    const previousForm = newPost

    setPosts((prev) => [optimisticPost, ...prev])
    setSearchTerm("")
    setCategoryFilter("all")
    setSortMode("latest")
    setNewPost({ title: "", content: "", categoryId: "" })
    setIsNewPostOpen(false)
    setIsSubmitting(true)
    toast.success("Discussion posted successfully!")

    try {
      const res = await fetch("/api/member/forum/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to create discussion")

      setPosts((prev) =>
        prev.map((post) =>
          post.id === tempId ? { ...data, replies: data.replies ?? [] } : post
        )
      )
    } catch (err) {
      setPosts(previousPosts)
      setNewPost(previousForm)
      setIsNewPostOpen(true)
      toast.error(err instanceof Error ? err.message : "Failed to create discussion")
    } finally {
      setIsSubmitting(false)
    }
  }

  const openThread = async (post: ForumPost) => {
    if (post.id.startsWith("temp-")) return
    try {
      const res = await fetch(`/api/member/forum/threads/${post.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load discussion")

      setSelectedPost(data)
      setNewReply("")
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id ? { ...data, views: data.views } : p
        )
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load discussion")
    }
  }

  const applyThreadLike = (postId: string, likes: number, liked: boolean) => {
    const update = (post: ForumPost) =>
      post.id === postId ? { ...post, likes, liked } : post
    setPosts((prev) => prev.map(update))
    setSelectedPost((prev) => (prev ? update(prev) : prev))
  }

  const applyReplyLike = (postId: string, replyId: string, likes: number, liked: boolean) => {
    const update = (post: ForumPost) =>
      post.id === postId
        ? {
            ...post,
            replies: post.replies.map((reply) =>
              reply.id === replyId ? { ...reply, likes, liked } : reply
            ),
          }
        : post
    setPosts((prev) => prev.map(update))
    setSelectedPost((prev) => (prev ? update(prev) : prev))
  }

  const handleLike = async (postId: string) => {
    if (!hasFullAccess) return
    const current = posts.find((post) => post.id === postId) ?? selectedPost
    if (!current || current.id !== postId) return

    const previousLikes = current.likes
    const previousLiked = Boolean(current.liked)
    const nextLiked = !previousLiked
    applyThreadLike(postId, Math.max(0, previousLikes + (nextLiked ? 1 : -1)), nextLiked)

    try {
      const res = await fetch(`/api/member/forum/threads/${postId}/like`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to like")
      applyThreadLike(postId, data.likes, Boolean(data.liked))
    } catch (err) {
      applyThreadLike(postId, previousLikes, previousLiked)
      toast.error(err instanceof Error ? err.message : "Failed to like")
    }
  }

  const handleReplyLike = async (postId: string, replyId: string) => {
    if (!hasFullAccess) return
    const currentPost =
      (selectedPost?.id === postId ? selectedPost : null) ??
      posts.find((post) => post.id === postId)
    const currentReply = currentPost?.replies.find((reply) => reply.id === replyId)
    if (!currentReply) return

    const previousLikes = currentReply.likes
    const previousLiked = Boolean(currentReply.liked)
    const nextLiked = !previousLiked
    applyReplyLike(postId, replyId, Math.max(0, previousLikes + (nextLiked ? 1 : -1)), nextLiked)

    try {
      const res = await fetch(`/api/member/forum/replies/${replyId}/like`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to like")
      applyReplyLike(postId, replyId, data.likes, Boolean(data.liked))
    } catch (err) {
      applyReplyLike(postId, replyId, previousLikes, previousLiked)
      toast.error(err instanceof Error ? err.message : "Failed to like")
    }
  }

  const handleAddReply = async () => {
    if (!newReply.trim() || !selectedPost) return
    setIsSubmitting(true)
    try {
      const res = await fetch(`/api/member/forum/threads/${selectedPost.id}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newReply, parentReplyId: replyTo?.id }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to post reply")

      const updatedPost = {
        ...selectedPost,
        replies: [...selectedPost.replies, data],
      }
      setSelectedPost(updatedPost)
      setPosts((prev) => prev.map((p) => (p.id === selectedPost.id ? updatedPost : p)))
      setNewReply("")
      setReplyTo(null)
      toast.success("Reply posted!")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to post reply")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSaveTopic = async () => {
    if (!selectedPost) return
    try {
      const res = await fetch(`/api/member/forum/threads/${selectedPost.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(topicDraft),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to edit topic")
      setSelectedPost(data)
      setPosts((prev) => prev.map((post) => (post.id === data.id ? data : post)))
      setEditingTopic(false)
      toast.success("Topic updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to edit topic")
    }
  }

  const handleSaveReply = async (replyId: string) => {
    if (!selectedPost) return
    try {
      const res = await fetch(`/api/member/forum/replies/${replyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editingReplyContent }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to edit reply")
      const updatedPost = {
        ...selectedPost,
        replies: selectedPost.replies.map((reply) =>
          reply.id === replyId ? { ...reply, ...data } : reply
        ),
      }
      setSelectedPost(updatedPost)
      setPosts((prev) => prev.map((post) => (post.id === selectedPost.id ? updatedPost : post)))
      setEditingReplyId(null)
      toast.success("Reply updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to edit reply")
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        Loading forums...
      </div>
    )
  }

  if (selectedPost) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-3">
            <Button variant="ghost" size="sm" className="-ml-2" onClick={() => setSelectedPost(null)}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to topics
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              {selectedPost.isPinned && (
                <Badge variant="secondary" className="gap-1">
                  <Pin className="h-3 w-3" />
                  Pinned
                </Badge>
              )}
              {selectedPost.isLocked && (
                <Badge variant="outline" className="gap-1">
                  <Lock className="h-3 w-3" />
                  Locked
                </Badge>
              )}
              <Badge variant="outline">{selectedPost.categoryName}</Badge>
            </div>
            <h1 className="text-3xl font-bold tracking-tight">{selectedPost.title}</h1>
            <p className="text-sm text-muted-foreground">
              {selectedPost.replies.length} replies · {selectedPost.views} views · {selectedPost.likes} likes
            </p>
          </div>
        </div>

        <Card>
          <CardContent className="divide-y p-0">
            <article className="flex gap-4 bg-primary/5 p-5">
              <Avatar className="h-11 w-11">
                <AvatarFallback>{getForumInitials(selectedPost.authorName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <Link
                    href={`/member/members/${encodeURIComponent(selectedPost.authorIcPassport || selectedPost.authorId)}`}
                    className="font-semibold hover:underline"
                  >
                    {selectedPost.authorName}
                  </Link>
                  <span className="text-muted-foreground">{formatForumTime(selectedPost.date)}</span>
                  <Badge variant="secondary">Original post</Badge>
                </div>
                {editingTopic ? (
                  <div className="space-y-2">
                    <Input
                      value={topicDraft.title}
                      onChange={(e) => setTopicDraft((prev) => ({ ...prev, title: e.target.value }))}
                    />
                    <Textarea
                      rows={4}
                      value={topicDraft.content}
                      onChange={(e) => setTopicDraft((prev) => ({ ...prev, content: e.target.value }))}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => void handleSaveTopic()}>Save</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingTopic(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap leading-relaxed">{selectedPost.content}</p>
                )}
                {profile?.icPassport === selectedPost.authorId && isWithinEditWindow(selectedPost.date) && !editingTopic ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setTopicDraft({ title: selectedPost.title, content: selectedPost.content })
                      setEditingTopic(true)
                    }}
                  >
                    Edit topic
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleLike(selectedPost.id)}
                  disabled={!hasFullAccess}
                >
                  <ThumbsUp className="mr-2 h-4 w-4" />
                  {selectedPost.likes} Likes
                </Button>
              </div>
            </article>

            {orderForumReplies(selectedPost.replies).map((reply, index) => (
              <article
                key={reply.id}
                className={cn("flex gap-4 bg-muted/20 p-5", reply.depth > 0 && "bg-muted/40")}
                style={reply.depth > 0 ? { paddingLeft: `${1.25 + reply.depth * 1.5}rem` } : undefined}
              >
                <Avatar className="h-11 w-11">
                  <AvatarFallback>{getForumInitials(reply.authorName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <Link
                      href={`/member/members/${encodeURIComponent(reply.authorId)}`}
                      className="font-semibold hover:underline"
                    >
                      {reply.authorName}
                    </Link>
                    <span className="text-muted-foreground">{formatForumTime(reply.date)}</span>
                    <Badge variant="outline">Comment #{index + 1}</Badge>
                    {reply.parentAuthorName || reply.parentReplyId ? (
                      <span className="text-xs text-muted-foreground">
                        Replying to {reply.parentAuthorName || "a comment"}
                      </span>
                    ) : null}
                  </div>
                  {editingReplyId === reply.id ? (
                    <div className="space-y-2">
                      <Textarea
                        rows={3}
                        value={editingReplyContent}
                        onChange={(e) => setEditingReplyContent(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={() => void handleSaveReply(reply.id)}>Save</Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingReplyId(null)}>Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <p className="whitespace-pre-wrap leading-relaxed">{reply.content}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {hasFullAccess && !selectedPost.isLocked ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setReplyTo({ id: reply.id, authorName: reply.authorName })}
                      >
                        Reply
                      </Button>
                    ) : null}
                    {profile?.icPassport === reply.authorId && isWithinEditWindow(reply.date) ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingReplyId(reply.id)
                          setEditingReplyContent(reply.content)
                        }}
                      >
                        Edit
                      </Button>
                    ) : null}
                    {reply.authorId !== profile?.icPassport ? (
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/member/messages?to=${encodeURIComponent(reply.authorId)}`}>
                          Message
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </CardContent>
        </Card>

        {hasFullAccess && !selectedPost.isLocked ? (
          <Card>
            <CardContent className="space-y-3 p-5">
              <h2 className="flex items-center gap-2 font-semibold">
                <MessageSquare className="h-5 w-5" />
                {replyTo ? `Reply to ${replyTo.authorName}` : "Reply to this topic"}
              </h2>
              {replyTo ? (
                <Button variant="ghost" size="sm" onClick={() => setReplyTo(null)}>
                  Cancel reply to comment
                </Button>
              ) : null}
              <Textarea
                placeholder="Write your reply..."
                rows={4}
                value={newReply}
                onChange={(e) => setNewReply(e.target.value)}
              />
              <div className="flex justify-end">
                <Button onClick={handleAddReply} disabled={!newReply.trim() || isSubmitting}>
                  {isSubmitting ? "Posting..." : "Post Reply"}
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <p className="text-sm text-muted-foreground">
            {selectedPost.isLocked
              ? "This discussion is locked. New replies are not allowed."
              : "Renew your membership to reply to discussions."}
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Forums"
        description={
          hasFullAccess
            ? "Join member discussions, ask questions, and share updates."
            : "Read past member discussions."
        }
        actions={
          hasFullAccess ? (
            <Button onClick={() => setIsNewPostOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              New Topic
            </Button>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        <Card className="h-fit">
          <CardContent className="space-y-1 p-3">
            <p className="flex items-center gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" />
              Categories
            </p>
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={cn(
                "flex w-full items-center justify-between rounded-md px-3 py-2 text-sm",
                categoryFilter === "all" ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted"
              )}
            >
              <span>All topics</span>
              <span className="text-xs text-muted-foreground">{posts.length}</span>
            </button>
            {categories.map((category) => {
              const count = posts.filter((post) => post.categoryId === category.id).length
              return (
                <button
                  key={category.id}
                  type="button"
                  onClick={() => setCategoryFilter(category.id)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm",
                    categoryFilter === category.id
                      ? "bg-primary/10 font-medium text-primary"
                      : "hover:bg-muted"
                  )}
                >
                  <span>{category.name}</span>
                  <span className="text-xs text-muted-foreground">{count}</span>
                </button>
              )
            })}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <SearchBar
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Search topics..."
                className="sm:max-w-sm"
              />
              <div className="flex gap-2">
                <Button
                  variant={sortMode === "latest" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSortMode("latest")}
                >
                  <Clock className="mr-2 h-4 w-4" />
                  Latest
                </Button>
                <Button
                  variant={sortMode === "top" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSortMode("top")}
                >
                  <TrendingUp className="mr-2 h-4 w-4" />
                  Top
                </Button>
              </div>
            </div>

            <div className="hidden grid-cols-[minmax(0,1fr)_88px_88px_140px] gap-3 border-b px-3 pb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground md:grid">
              <span>Topic</span>
              <span className="text-center">Replies</span>
              <span className="text-center">Views</span>
              <span>Activity</span>
            </div>

            {sortedPosts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MessageSquare className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No topics yet</p>
                <p className="text-sm text-muted-foreground">Be the first to start a discussion</p>
                {hasFullAccess && (
                  <Button className="mt-4" onClick={() => setIsNewPostOpen(true)}>
                    Start Topic
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y">
                {sortedPosts.map((post) => {
                  const activity = getForumLastActivity(post)
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => openThread(post)}
                      className="grid w-full gap-3 px-3 py-4 text-left hover:bg-muted/40 md:grid-cols-[minmax(0,1fr)_88px_88px_140px] md:items-center"
                    >
                      <div className="flex min-w-0 gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback>{getForumInitials(post.authorName)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {post.isPinned && (
                              <Pin className="h-3.5 w-3.5 text-primary" />
                            )}
                            {post.isLocked && (
                              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                            )}
                            <p className="truncate font-semibold">{post.title}</p>
                          </div>
                          <p className="mt-1 truncate text-sm text-muted-foreground">
                            {post.authorName} · {post.categoryName}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground md:contents">
                        <span className="md:text-center">
                          <MessageSquare className="mr-1 inline h-3.5 w-3.5 md:hidden" />
                          {post.replies?.length ?? 0}
                          <span className="md:hidden"> replies</span>
                        </span>
                        <span className="md:text-center">
                          <Eye className="mr-1 inline h-3.5 w-3.5 md:hidden" />
                          {post.views}
                          <span className="md:hidden"> views</span>
                        </span>
                        <span className="text-sm">
                          <span className="block truncate font-medium text-foreground">
                            {activity.authorName}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {formatForumTime(activity.date)}
                          </span>
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={isNewPostOpen} onOpenChange={setIsNewPostOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Start a New Topic</DialogTitle>
            <DialogDescription>
              Share your thoughts, ask questions, or start a conversation
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title *</Label>
              <Input
                placeholder="Enter topic title..."
                value={newPost.title}
                onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
              />
            </div>

            <div className="space-y-2">
              <Label>Category *</Label>
              <Select
                value={newPost.categoryId}
                onValueChange={(value) => setNewPost({ ...newPost, categoryId: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Content *</Label>
              <Textarea
                placeholder="Write your topic..."
                rows={5}
                value={newPost.content}
                onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={handleCreatePost}
              disabled={!isNewPostComplete || isSubmitting}
            >
              {isSubmitting ? "Posting..." : "Post Topic"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
