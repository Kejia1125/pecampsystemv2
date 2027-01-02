"use client"

import * as React from "react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SearchBar } from "@/components/search-bar"
import { matchesSearchQuery } from "@/lib/member-search"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { RecipientPicker } from "@/components/recipient-picker"
import { Checkbox } from "@/components/ui/checkbox"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { MessageConversationPanel } from "@/components/message-conversation"
import {
  ADMIN_CONVERSATION_ID,
  buildMessageConversations,
  conversationMatchesSearch,
  mergeMessageRecords,
  normalizeParticipantId,
  replySubject,
} from "@/lib/message-conversations"
import {
  formatForumTime,
  getForumInitials,
  getForumLastActivity,
} from "@/lib/forum-display"
import { isWithinEditWindow } from "@/lib/edit-window"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"
import {
  compareAnnouncementsByTimeSort,
  isAnnouncementHighlighted,
  type AnnouncementTimeSort,
} from "@/lib/announcement-display"
import { orderForumReplies } from "@/lib/forum-display"
import type {
  Announcement,
  AnnouncementPriority,
  AnnouncementTarget,
  ForumPost,
  Message,
} from "@/lib/types"
import {
  Megaphone,
  CheckCircle,
  Clock,
  MessageSquare,
  Mail,
  Plus,
  Pin,
  Pencil,
  Trash2,
  Users,
  Lock,
  EyeOff,
  Flag,
  ArrowLeft,
  AlertCircle,
  Bell,
  Info,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"

type Recipient = {
  id: string
  name: string
  email: string
  icPassport?: string
  applicationId?: string
  certificateNumber?: string | null
  institution?: string
}

const PRIORITY_OPTIONS: { value: AnnouncementPriority; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "important", label: "Important" },
  { value: "urgent", label: "Urgent" },
]

const CATEGORY_OPTIONS = ["General", "Technical", "Membership", "Education"]

const TARGET_OPTIONS: { value: AnnouncementTarget; label: string }[] = [
  { value: "all", label: "All Members" },
  { value: "active", label: "Active Members" },
  { value: "pending", label: "Pending Applicants" },
  { value: "volunteers", label: "Volunteers" },
  { value: "speakers", label: "Speakers" },
]

const targetLabel = (target: AnnouncementTarget) =>
  TARGET_OPTIONS.find((o) => o.value === target)?.label ?? target

function StatCard({
  title,
  value,
  icon: Icon,
  iconClassName,
}: {
  title: string
  value: number | string
  icon: LucideIcon
  iconClassName: string
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
          </div>
          <div className={cn("rounded-lg p-3", iconClassName)}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const tabTriggerClass =
  "h-auto w-auto flex-none gap-2 rounded-md border border-transparent px-4 py-2 font-medium text-muted-foreground shadow-none data-[state=active]:border-border data-[state=active]:bg-background data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-sm"

const primaryActionBtnClass = "bg-primary text-primary-foreground hover:bg-primary/90"

type AnnouncementFormState = {
  title: string
  content: string
  priority: AnnouncementPriority
  category: string
  target: AnnouncementTarget
  pinned: boolean
  scheduled: boolean
  publishDate: string
}

const emptyForm = (): AnnouncementFormState => ({
  title: "",
  content: "",
  priority: "normal",
  category: "General",
  target: "all",
  pinned: false,
  scheduled: false,
  publishDate: "",
})

const emptyComposeForm = () => ({
  recipientMode: "member" as "member" | "group",
  toId: "",
  target: "all" as AnnouncementTarget,
  subject: "",
  content: "",
  sendMessage: true,
  sendEmail: true,
})

export default function AdminCommunicationPage() {
  const [announcements, setAnnouncements] = React.useState<Announcement[]>([])
  const [forumThreads, setForumThreads] = React.useState<ForumPost[]>([])
  const [inbox, setInbox] = React.useState<Message[]>([])
  const [sent, setSent] = React.useState<Message[]>([])
  const [recipients, setRecipients] = React.useState<Recipient[]>([])
  const [searchTerm, setSearchTerm] = React.useState("")
  const [announcementSort, setAnnouncementSort] = React.useState<AnnouncementTimeSort>("default")
  const [activeTab, setActiveTab] = React.useState("announcements")
  const [isLoading, setIsLoading] = React.useState(true)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingAnnouncement, setEditingAnnouncement] = React.useState<Announcement | null>(null)
  const [readingAnnouncement, setReadingAnnouncement] = React.useState<Announcement | null>(null)
  const [form, setForm] = React.useState<AnnouncementFormState>(emptyForm)
  const [isSaving, setIsSaving] = React.useState(false)
  const [composeOpen, setComposeOpen] = React.useState(false)
  const [composeForm, setComposeForm] = React.useState(emptyComposeForm)
  const [isSending, setIsSending] = React.useState(false)
  const [selectedPartnerId, setSelectedPartnerId] = React.useState<string | null>(null)
  const [selectedConversationId, setSelectedConversationId] = React.useState<string | null>(null)
  const [isReplying, setIsReplying] = React.useState(false)
  const [selectedThread, setSelectedThread] = React.useState<ForumPost | null>(null)
  const [threadReply, setThreadReply] = React.useState("")
  const [isModerating, setIsModerating] = React.useState(false)
  const [deleteTarget, setDeleteTarget] = React.useState<
    | { type: "announcement"; announcement: Announcement }
    | { type: "thread"; thread: ForumPost }
    | { type: "reply"; replyId: string }
    | null
  >(null)
  const [isDeleting, setIsDeleting] = React.useState(false)

  const loadData = React.useCallback(async (showError = false) => {
    try {
      const [announcementsRes, forumsRes, messagesRes, recipientsRes] = await Promise.all([
        fetch("/api/admin/announcements"),
        fetch("/api/admin/forum/threads"),
        fetch("/api/admin/messages"),
        fetch("/api/admin/messages/recipients"),
      ])

      const announcementsData = await announcementsRes.json()
      const forumsData = await forumsRes.json()
      const messagesData = await messagesRes.json()
      const recipientsData = await recipientsRes.json()

      if (announcementsRes.ok) {
        setAnnouncements(announcementsData.announcements ?? [])
      }
      if (forumsRes.ok) {
        setForumThreads(forumsData.threads ?? [])
      }
      if (messagesRes.ok) {
        setInbox(messagesData.inbox ?? [])
        setSent(messagesData.sent ?? [])
      }
      if (recipientsRes.ok) {
        setRecipients(recipientsData.recipients ?? [])
      }
    } catch {
      if (showError) {
        toast.error("Failed to load communication data")
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadData(true)
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadData(false)
      }
    }, 5000)
    const refreshOnFocus = () => {
      void loadData(false)
    }
    window.addEventListener("focus", refreshOnFocus)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener("focus", refreshOnFocus)
    }
  }, [loadData])

  React.useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab")
    if (tab === "messages" || tab === "forums" || tab === "announcements") {
      setActiveTab(tab)
    }
  }, [])

  const publishedCount = announcements.filter((a) => a.status === "published").length
  const scheduledCount = announcements.filter((a) => a.status === "scheduled").length
  const unreadCount = inbox.filter((message) => !message.read).length

  const filteredAnnouncements = announcements
    .filter((item) =>
      matchesSearchQuery(searchTerm, [
        item.title,
        item.content,
        item.category,
        item.author,
      ])
    )
    .sort((a, b) => compareAnnouncementsByTimeSort(a, b, announcementSort))

  const filteredForumThreads = forumThreads
    .filter((thread) =>
      matchesSearchQuery(searchTerm, [
        thread.title,
        thread.content,
        thread.authorName,
        thread.categoryName,
        thread.status,
      ])
    )
    .sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
    return (
        new Date(getForumLastActivity(b).date).getTime() -
        new Date(getForumLastActivity(a).date).getTime()
      )
    })

  const conversations = buildMessageConversations(
    mergeMessageRecords(inbox, sent),
    ADMIN_CONVERSATION_ID
  )
  const filteredConversations = conversations.filter((conversation) =>
    conversationMatchesSearch(conversation, searchTerm)
  )

  const openCreateDialog = () => {
    setEditingAnnouncement(null)
    setForm(emptyForm())
    setDialogOpen(true)
  }

  const openEditDialog = (announcement: Announcement) => {
    setEditingAnnouncement(announcement)
    setForm({
      title: announcement.title,
      content: announcement.content,
      priority: announcement.priority,
      category: announcement.category,
      target: announcement.target,
      pinned: announcement.pinned,
      scheduled: announcement.status === "scheduled",
      publishDate: announcement.publishDate ?? "",
    })
    setDialogOpen(true)
  }

  const openComposeDialog = (prefill?: Partial<ReturnType<typeof emptyComposeForm>>) => {
    setComposeForm({ ...emptyComposeForm(), ...prefill })
    setComposeOpen(true)
  }

  const handleSaveAnnouncement = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      toast.error("Title and content are required")
      return
    }
    if (form.scheduled && !form.publishDate) {
      toast.error("Publish date is required when scheduling")
      return
    }

      const payload = {
        title: form.title.trim(),
        content: form.content.trim(),
        priority: form.priority,
        category: form.category,
        target: form.target,
        pinned: form.pinned,
        scheduled: form.scheduled,
        publishDate: form.scheduled ? form.publishDate : undefined,
      }
    const announcementId = editingAnnouncement?.id
    const url = announcementId
      ? `/api/admin/announcements/${announcementId}`
        : "/api/admin/announcements"
    const method = announcementId ? "PATCH" : "POST"
    const body = announcementId
        ? {
            title: payload.title,
            content: payload.content,
            priority: payload.priority,
            category: payload.category,
            target: payload.target,
            pinned: payload.pinned,
            status: form.scheduled ? "scheduled" : "published",
            publishDate: form.scheduled ? form.publishDate : undefined,
          }
        : payload

    setDialogOpen(false)
    setEditingAnnouncement(null)
    setForm(emptyForm())
    setIsSaving(true)
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to save announcement")

      toast.success(
        announcementId ? "Announcement updated" : "Announcement published"
      )
      loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save announcement")
    } finally {
      setIsSaving(false)
    }
  }

  const handleTogglePin = async (announcement: Announcement) => {
    const nextPinned = !announcement.pinned
    const previousAnnouncements = announcements
    setAnnouncements((current) =>
      current.map((item) =>
        item.id === announcement.id ? { ...item, pinned: nextPinned } : item
      )
    )
    toast.success(nextPinned ? "Announcement pinned" : "Announcement unpinned")
    try {
      const res = await fetch(`/api/admin/announcements/${announcement.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned: nextPinned }),
      })
      if (!res.ok) throw new Error("Failed to update pin status")
      loadData()
    } catch {
      setAnnouncements(previousAnnouncements)
      toast.error("Failed to update pin status")
    }
  }

  const handleDelete = (announcement: Announcement) => {
    setDeleteTarget({ type: "announcement", announcement })
  }

  const handleSendMessage = async () => {
    if (!composeForm.subject.trim() || !composeForm.content.trim()) {
      toast.error("Subject and message are required")
      return
    }
    if (composeForm.recipientMode === "member" && !composeForm.toId) {
      toast.error("Select a member")
      return
    }
    if (!composeForm.sendMessage && !composeForm.sendEmail) {
      toast.error("Choose a delivery method")
      return
    }

    const payload = {
      toId: composeForm.recipientMode === "member" ? composeForm.toId : undefined,
      target: composeForm.recipientMode === "group" ? composeForm.target : undefined,
      subject: composeForm.subject.trim(),
      content: composeForm.content.trim(),
      sendMessage: composeForm.sendMessage,
      sendEmail: composeForm.sendEmail,
    }
    const partnerId =
      composeForm.recipientMode === "member" ? composeForm.toId : null
    setComposeOpen(false)
    setComposeForm(emptyComposeForm())
    setActiveTab("messages")
    if (partnerId) {
      setSelectedPartnerId(partnerId)
    }
    setIsSending(true)
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to send message")

      await loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message")
    } finally {
      setIsSending(false)
    }
  }

  const handleSelectConversation = async (partnerId: string, messages: Message[]) => {
    setSelectedPartnerId(partnerId)
    const unread = messages.filter(
      (message) => !message.read && message.to === ADMIN_CONVERSATION_ID
    )
    await Promise.all(
      unread.map(async (message) => {
        try {
          const res = await fetch(`/api/admin/messages/${message.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ read: true }),
          })
          const data = await res.json()
          if (res.ok) {
            setInbox((prev) =>
              prev.map((item) => (item.id === data.id ? { ...item, ...data } : item))
            )
          }
    } catch {
          // Non-blocking
        }
      })
    )
  }

  const handleSendConversationReply = async (content: string) => {
    const conversation = conversations.find(
      (item) =>
        selectedConversationId !== null &&
        item.conversationId === selectedConversationId
    )
    if (!conversation) return false

    setIsReplying(true)
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toId: conversation.partnerId,
          subject: replySubject(conversation.topicSubject),
          content,
          sendMessage: true,
          sendEmail: false,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to send message")
      await loadData()
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message")
      return false
    } finally {
      setIsReplying(false)
    }
  }

  const openThread = async (thread: ForumPost) => {
    try {
      const res = await fetch(`/api/admin/forum/threads/${thread.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load discussion")
      setSelectedThread(data)
      setThreadReply("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load discussion")
    }
  }

  const refreshSelectedThread = async (threadId: string) => {
    const res = await fetch(`/api/admin/forum/threads/${threadId}`)
    const data = await res.json()
    if (res.ok) setSelectedThread(data)
    await loadData()
  }

  const handleModerateThread = async (
    thread: ForumPost,
    patch: { isPinned?: boolean; isLocked?: boolean; status?: "active" | "hidden" | "flagged" }
  ) => {
    const previousThreads = forumThreads
    const previousThread = selectedThread
    setForumThreads((current) =>
      current.map((item) => (item.id === thread.id ? { ...item, ...patch } : item))
    )
    if (selectedThread?.id === thread.id) {
      setSelectedThread({ ...selectedThread, ...patch })
    }
    toast.success("Discussion updated")
    setIsModerating(true)
    try {
      const res = await fetch(`/api/admin/forum/threads/${thread.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update discussion")
      await refreshSelectedThread(thread.id)
    } catch (err) {
      setForumThreads(previousThreads)
      setSelectedThread(previousThread)
      toast.error(err instanceof Error ? err.message : "Failed to update discussion")
    } finally {
      setIsModerating(false)
    }
  }

  const handleDeleteThread = (thread: ForumPost) => {
    setDeleteTarget({ type: "thread", thread })
  }

  const handleDeleteReply = (replyId: string) => {
    if (!selectedThread) return
    setDeleteTarget({ type: "reply", replyId })
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    const target = deleteTarget
    const threadId = selectedThread?.id
    const previousAnnouncements = announcements
    const previousThreads = forumThreads
    const previousThread = selectedThread
    if (target.type === "announcement") {
      setAnnouncements((current) =>
        current.filter((item) => item.id !== target.announcement.id)
      )
      toast.success("Announcement deleted")
    } else if (target.type === "thread") {
      setForumThreads((current) => current.filter((item) => item.id !== target.thread.id))
      setSelectedThread(null)
      toast.success("Discussion deleted")
    } else if (previousThread) {
      const nextThread = {
        ...previousThread,
        replies: previousThread.replies.filter((reply) => reply.id !== target.replyId),
      }
      setSelectedThread(nextThread)
      setForumThreads((current) =>
        current.map((item) => (item.id === nextThread.id ? nextThread : item))
      )
      toast.success("Reply deleted")
    }
    setDeleteTarget(null)
    setIsDeleting(true)
    try {
      if (target.type === "announcement") {
        const res = await fetch(
          `/api/admin/announcements/${target.announcement.id}`,
          { method: "DELETE" }
        )
        if (!res.ok) throw new Error("Failed to delete announcement")
        await loadData()
      } else if (target.type === "thread") {
        const res = await fetch(`/api/admin/forum/threads/${target.thread.id}`, {
          method: "DELETE",
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to delete discussion")
        await loadData()
      } else {
        if (!threadId) return
        const res = await fetch(`/api/admin/forum/replies/${target.replyId}`, {
          method: "DELETE",
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to delete reply")
        await refreshSelectedThread(threadId)
      }
    } catch (err) {
      setAnnouncements(previousAnnouncements)
      setForumThreads(previousThreads)
      setSelectedThread(previousThread)
      toast.error(err instanceof Error ? err.message : "Failed to delete")
    } finally {
      setIsDeleting(false)
    }
  }

  const deleteDialogCopy =
    deleteTarget?.type === "announcement"
      ? {
          title: "Delete announcement",
          description: `Delete "${deleteTarget.announcement.title}"? This cannot be undone.`,
        }
      : deleteTarget?.type === "thread"
        ? {
            title: "Delete discussion",
            description: `Delete "${deleteTarget.thread.title}"? This cannot be undone.`,
          }
        : {
            title: "Delete reply",
            description: "Delete this reply? This cannot be undone.",
          }

  const handleAdminReply = async () => {
    if (!selectedThread || !threadReply.trim()) {
      toast.error("Reply content is required")
      return
    }
    setIsModerating(true)
    try {
      const res = await fetch(`/api/admin/forum/threads/${selectedThread.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: threadReply.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to post reply")
      toast.success("Reply posted")
      setThreadReply("")
      await refreshSelectedThread(selectedThread.id)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to post reply")
    } finally {
      setIsModerating(false)
    }
  }

  const priorityColors: Record<AnnouncementPriority, string> = {
    normal: "bg-muted text-muted-foreground",
    important: "bg-amber-500/15 text-amber-600 border-amber-500/20",
    urgent: "bg-red-500/15 text-red-600 border-red-500/20",
  }

  const priorityIcons: Record<AnnouncementPriority, React.ReactNode> = {
    normal: <Info className="h-4 w-4" />,
    important: <Bell className="h-4 w-4" />,
    urgent: <AlertCircle className="h-4 w-4" />,
  }

  const PriorityBadge = ({ priority }: { priority: AnnouncementPriority }) => (
    <Badge className={priorityColors[priority]}>
      <span className="mr-1">{priorityIcons[priority]}</span>
      {priority}
    </Badge>
  )

  const CategoryBadge = ({ category }: { category: string }) => (
    <Badge
      variant="outline"
      className="rounded-full border-border/60 bg-muted/50 font-normal text-foreground"
    >
      {category}
    </Badge>
  )

  const TargetBadge = ({ target }: { target: AnnouncementTarget }) => (
    <Badge className="gap-1 rounded-full border-0 bg-secondary font-normal text-secondary-foreground hover:bg-secondary">
      <Users className="h-3 w-3" />
      {targetLabel(target)}
    </Badge>
  )

  const AnnouncementCard = ({ announcement }: { announcement: Announcement }) => (
    <Card
      className={cn(
        "shadow-sm transition-all hover:shadow-md",
        isAnnouncementHighlighted(announcement) && "border-primary/50 bg-primary/5",
        announcement.priority === "urgent" && "border-l-4 border-l-red-500",
        announcement.priority === "important" && "border-l-4 border-l-amber-500"
      )}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {isAnnouncementHighlighted(announcement) && (
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                  <Pin className="mr-1 h-3 w-3" />
                  Pinned
                </Badge>
              )}
              <PriorityBadge priority={announcement.priority} />
              <CategoryBadge category={announcement.category} />
              <TargetBadge target={announcement.target} />
              {announcement.status === "scheduled" && (
                <Badge
                  variant="outline"
                  className="rounded-full font-normal text-muted-foreground"
                >
                  Scheduled
                </Badge>
              )}
            </div>
            <button
              type="button"
              className="w-full text-left"
              onClick={() => setReadingAnnouncement(announcement)}
            >
              <h3 className="font-semibold leading-snug">{announcement.title}</h3>
              <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                {announcement.content}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                {announcement.date}
                {announcement.author ? ` · ${announcement.author}` : ""}
              </p>
            </button>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-8 w-8",
                isAnnouncementHighlighted(announcement) && "text-primary"
              )}
              onClick={() => handleTogglePin(announcement)}
            >
              <Pin className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground"
              onClick={() => openEditDialog(announcement)}
              disabled={!isWithinEditWindow(announcement.createdAt)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              onClick={() => handleDelete(announcement)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )

  const canPublish = form.title.trim().length > 0 && form.content.trim().length > 0
  const canSend =
    composeForm.subject.trim().length > 0 &&
    composeForm.content.trim().length > 0 &&
    (composeForm.sendMessage || composeForm.sendEmail) &&
    (composeForm.recipientMode === "group" || Boolean(composeForm.toId))

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Communication Management</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openComposeDialog()}>
              <Mail className="mr-2 h-4 w-4" />
              Compose Message
          </Button>
          <Button className={primaryActionBtnClass} onClick={openCreateDialog}>
            <Plus className="mr-2 h-4 w-4" />
            New Announcement
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Announcements"
          value={announcements.length}
          icon={Megaphone}
          iconClassName="bg-primary/10 text-primary"
        />
        <StatCard
          title="Published"
          value={publishedCount}
          icon={CheckCircle}
          iconClassName="bg-primary/10 text-primary"
        />
        <StatCard
          title="Scheduled"
          value={scheduledCount}
          icon={Clock}
          iconClassName="bg-primary/10 text-primary"
        />
        <StatCard
          title="Forum Posts"
          value={forumThreads.length}
          icon={MessageSquare}
          iconClassName="bg-primary/10 text-primary"
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value)
          if (value !== "forums") setSelectedThread(null)
        }}
        className="space-y-4"
      >
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Communication Records</CardTitle>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <SearchBar
            value={searchTerm}
                onChange={setSearchTerm}
                placeholder={
                  activeTab === "forums"
                    ? "Search discussions..."
                    : activeTab === "messages"
                      ? "Search messages..."
                      : "Search announcements..."
                }
                className="sm:w-[360px]"
          />
              {activeTab === "announcements" ? (
                <Select
                  value={announcementSort}
                  onValueChange={(value) => setAnnouncementSort(value as AnnouncementTimeSort)}
                >
                  <SelectTrigger className="w-full sm:w-[170px]">
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="default">Priority first</SelectItem>
                    <SelectItem value="nearest">Time nearest</SelectItem>
                    <SelectItem value="oldest">Time oldest</SelectItem>
                  </SelectContent>
                </Select>
              ) : null}
              </div>
        </div>
          </CardHeader>
          <CardContent className="space-y-4">
        <TabsList className="inline-flex h-auto w-full justify-start gap-1 rounded-lg bg-muted/50 p-1">
          <TabsTrigger value="announcements" className={tabTriggerClass}>
            <Megaphone className="h-4 w-4" />
            Announcements
          </TabsTrigger>
          <TabsTrigger value="forums" className={tabTriggerClass}>
            <MessageSquare className="h-4 w-4" />
            Forums
          </TabsTrigger>
          <TabsTrigger value="messages" className={tabTriggerClass}>
            <Mail className="h-4 w-4" />
            Messages
            {unreadCount > 0 && (
              <Badge variant="destructive" className="ml-1 h-5 px-1.5">
                {unreadCount}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        {activeTab === "announcements" && (
          <div className="space-y-4">
            {isLoading ? (
              <div className="py-12 text-center text-muted-foreground">
                Loading announcements...
              </div>
            ) : filteredAnnouncements.length === 0 ? (
              <div className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
                No announcements found.
              </div>
            ) : (
              filteredAnnouncements.map((announcement) => (
                <AnnouncementCard key={announcement.id} announcement={announcement} />
              ))
            )}
          </div>
        )}

        {activeTab === "forums" && (
          <div className="space-y-3">
            {selectedThread ? (
          <div className="space-y-4">
                <Button
                  variant="ghost"
                  size="sm"
                  className="-ml-2"
                  onClick={() => setSelectedThread(null)}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to topics
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                  {selectedThread.isPinned && <Badge variant="secondary">Pinned</Badge>}
                  {selectedThread.isLocked && <Badge variant="outline">Locked</Badge>}
                  {selectedThread.status === "hidden" && <Badge variant="outline">Hidden</Badge>}
                  {selectedThread.status === "flagged" && <Badge variant="destructive">Flagged</Badge>}
                  <Badge variant="outline">{selectedThread.categoryName}</Badge>
              </div>
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">{selectedThread.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {selectedThread.replies.length} replies · {selectedThread.views} views ·{" "}
                    {selectedThread.likes} likes
                  </p>
          </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isModerating}
                    onClick={() =>
                      handleModerateThread(selectedThread, { isPinned: !selectedThread.isPinned })
                    }
                  >
                    <Pin className="mr-2 h-4 w-4" />
                    {selectedThread.isPinned ? "Unpin" : "Pin"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isModerating}
                    onClick={() =>
                      handleModerateThread(selectedThread, { isLocked: !selectedThread.isLocked })
                    }
                  >
                    <Lock className="mr-2 h-4 w-4" />
                    {selectedThread.isLocked ? "Unlock" : "Lock"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isModerating}
                    onClick={() =>
                      handleModerateThread(selectedThread, {
                        status: selectedThread.status === "hidden" ? "active" : "hidden",
                      })
                    }
                  >
                    <EyeOff className="mr-2 h-4 w-4" />
                    {selectedThread.status === "hidden" ? "Restore" : "Hide"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isModerating}
                    onClick={() =>
                      handleModerateThread(selectedThread, {
                        status: selectedThread.status === "flagged" ? "active" : "flagged",
                      })
                    }
                  >
                    <Flag className="mr-2 h-4 w-4" />
                    {selectedThread.status === "flagged" ? "Unflag" : "Flag"}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive"
                    disabled={isModerating}
                    onClick={() => handleDeleteThread(selectedThread)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </Button>
                </div>
                <div className="divide-y rounded-lg border">
                  <article className="flex gap-4 p-5">
                    <Avatar className="h-11 w-11">
                      <AvatarFallback>{getForumInitials(selectedThread.authorName)}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold">{selectedThread.authorName}</span>
                        <span className="text-muted-foreground">
                          {formatForumTime(selectedThread.date)}
                        </span>
                        <Badge variant="secondary">Original post</Badge>
                      </div>
                      <p className="whitespace-pre-wrap leading-relaxed">{selectedThread.content}</p>
                    </div>
                  </article>
                  {orderForumReplies(selectedThread.replies).map((reply, index) => (
                    <article
                      key={reply.id}
                      className="flex gap-4 p-5"
                      style={reply.depth > 0 ? { paddingLeft: `${1.25 + reply.depth * 1.5}rem` } : undefined}
                    >
                      <Avatar className="h-11 w-11">
                        <AvatarFallback>{getForumInitials(reply.authorName)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-semibold">{reply.authorName}</span>
                            <span className="text-muted-foreground">
                              {formatForumTime(reply.date)}
                            </span>
                            <span className="text-xs text-muted-foreground">#{index + 1}</span>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive"
                            disabled={isModerating}
                            onClick={() => handleDeleteReply(reply.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{reply.content}</p>
                        <p className="text-xs text-muted-foreground">{reply.likes} likes</p>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="space-y-2 rounded-lg border p-4">
                  <Label htmlFor="admin-forum-reply">Admin reply</Label>
                  <Textarea
                    id="admin-forum-reply"
                    rows={4}
                    value={threadReply}
                    onChange={(e) => setThreadReply(e.target.value)}
                    placeholder="Write a moderation reply..."
                  />
                  <div className="flex justify-end">
                    <Button onClick={handleAdminReply} disabled={isModerating || !threadReply.trim()}>
                      Post Reply
                    </Button>
                  </div>
                </div>
              </div>
            ) : isLoading ? (
              <div className="py-12 text-center text-muted-foreground">Loading forums...</div>
            ) : filteredForumThreads.length === 0 ? (
              <div className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
                No forum posts yet.
              </div>
            ) : (
                    <div>
                <div className="hidden grid-cols-[minmax(0,1fr)_88px_88px_140px_96px] gap-3 border-b px-3 pb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground md:grid">
                  <span>Topic</span>
                  <span className="text-center">Replies</span>
                  <span className="text-center">Views</span>
                  <span>Activity</span>
                  <span className="text-right">Action</span>
                    </div>
                <div className="divide-y">
                  {filteredForumThreads.map((thread) => {
                    const activity = getForumLastActivity(thread)
                    return (
                      <div
                        key={thread.id}
                        className="grid gap-3 px-3 py-4 md:grid-cols-[minmax(0,1fr)_88px_88px_140px_96px] md:items-center"
                      >
                        <button
                          type="button"
                          onClick={() => openThread(thread)}
                          className="flex min-w-0 gap-3 text-left"
                        >
                          <Avatar className="h-10 w-10">
                            <AvatarFallback>{getForumInitials(thread.authorName)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              {thread.isPinned && <Pin className="h-3.5 w-3.5 text-primary" />}
                              {thread.isLocked && (
                                <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                              )}
                              <p className="truncate font-semibold">{thread.title}</p>
                              {thread.status === "hidden" && (
                                <Badge variant="outline">Hidden</Badge>
                              )}
                              {thread.status === "flagged" && (
                                <Badge variant="destructive">Flagged</Badge>
                              )}
                            </div>
                            <p className="mt-1 truncate text-sm text-muted-foreground">
                              {thread.authorName} · {thread.categoryName}
                            </p>
                          </div>
                        </button>
                        <span className="text-sm text-muted-foreground md:text-center">
                          {thread.replies.length}
                          <span className="md:hidden"> replies</span>
                        </span>
                        <span className="text-sm text-muted-foreground md:text-center">
                          {thread.views}
                          <span className="md:hidden"> views</span>
                        </span>
                        <span className="text-sm">
                          <span className="block truncate font-medium">{activity.authorName}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatForumTime(activity.date)}
                          </span>
                        </span>
                        <div className="md:text-right">
                          <Button variant="outline" size="sm" onClick={() => openThread(thread)}>
                            Moderate
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "messages" && (
          <div className="space-y-4">
            {isLoading ? (
              <div className="py-12 text-center text-muted-foreground">Loading messages...</div>
            ) : (
              <MessageConversationPanel
                conversations={filteredConversations}
                selectedPartnerId={selectedPartnerId}
                selectedConversationId={selectedConversationId}
                currentUserId={ADMIN_CONVERSATION_ID}
                viewerRole="admin"
                canReply
                isSending={isReplying}
                emptyListLabel="No conversations yet."
                emptyThreadLabel="Choose a member to view the conversation."
                onSelectConversation={(conversation) => {
                  setSelectedConversationId(conversation.conversationId)
                  void handleSelectConversation(conversation.partnerId, conversation.messages)
                }}
                onBack={() => {
                  setSelectedPartnerId(null)
                  setSelectedConversationId(null)
                }}
                onSendReply={handleSendConversationReply}
              />
            )}
          </div>
        )}
          </CardContent>
        </Card>
      </Tabs>

      <Dialog
        open={Boolean(readingAnnouncement)}
        onOpenChange={(open) => {
          if (!open) setReadingAnnouncement(null)
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {readingAnnouncement ? (
            <>
              <DialogHeader>
                <DialogTitle>{readingAnnouncement.title}</DialogTitle>
                <DialogDescription>
                  {readingAnnouncement.author}
                  {readingAnnouncement.date ? ` · ${readingAnnouncement.date}` : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                {isAnnouncementHighlighted(readingAnnouncement) && (
                  <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                    <Pin className="mr-1 h-3 w-3" />
                    Pinned
                  </Badge>
                )}
                <PriorityBadge priority={readingAnnouncement.priority} />
                <Badge variant="secondary">{readingAnnouncement.category}</Badge>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">
                {readingAnnouncement.content}
              </p>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    openEditDialog(readingAnnouncement)
                    setReadingAnnouncement(null)
                  }}
                  disabled={!isWithinEditWindow(readingAnnouncement.createdAt)}
                >
                  Edit
                </Button>
                <Button variant="outline" onClick={() => setReadingAnnouncement(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingAnnouncement ? "Edit Announcement" : "Create Announcement"}
            </DialogTitle>
            <DialogDescription>
              Post a new announcement to members
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="announcement-title">
                Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="announcement-title"
                placeholder="Announcement title"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                className="focus-visible:ring-primary"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="announcement-content">
                Content <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="announcement-content"
                placeholder="Write your announcement..."
                rows={5}
                value={form.content}
                onChange={(e) => setForm((prev) => ({ ...prev, content: e.target.value }))}
                className="focus-visible:ring-primary"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Priority</Label>
                <Select
                  value={form.priority}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      priority: value as AnnouncementPriority,
                    }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRIORITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, category: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORY_OPTIONS.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Target Audience</Label>
              <Select
                value={form.target}
                onValueChange={(value) =>
                  setForm((prev) => ({
                    ...prev,
                    target: value as AnnouncementTarget,
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TARGET_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {form.scheduled && (
              <div className="space-y-2">
                <Label htmlFor="publish-date">Publish Date</Label>
                <Input
                  id="publish-date"
                  type="date"
                  value={form.publishDate}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, publishDate: e.target.value }))
                  }
                />
              </div>
            )}

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Switch
                  id="pin-announcement"
                  checked={form.pinned}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, pinned: checked }))
                  }
                />
                <Label htmlFor="pin-announcement" className="font-normal">
                  Pin this announcement
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="schedule-announcement"
                  checked={form.scheduled}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, scheduled: checked }))
                  }
                />
                <Label htmlFor="schedule-announcement" className="font-normal">
                  Schedule for later
                </Label>
              </div>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
              Cancel
            </Button>
            </DialogClose>
            <Button
              className={primaryActionBtnClass}
              disabled={!canPublish || isSaving}
              onClick={handleSaveAnnouncement}
            >
              {editingAnnouncement ? "Save Changes" : "Publish Announcement"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Compose Message</DialogTitle>
            <DialogDescription>
              Choose a recipient, write the message, then select how it should be delivered
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Send to</Label>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={composeForm.recipientMode === "member" ? "default" : "outline"}
                  onClick={() =>
                    setComposeForm((prev) => ({ ...prev, recipientMode: "member" }))
                  }
                >
                  One member
                </Button>
                <Button
                  type="button"
                  variant={composeForm.recipientMode === "group" ? "default" : "outline"}
                  onClick={() =>
                    setComposeForm((prev) => ({ ...prev, recipientMode: "group" }))
                  }
                >
                  Member group
                </Button>
              </div>
            </div>
            {composeForm.recipientMode === "member" ? (
              <div className="space-y-2">
                <Label>Member</Label>
                <RecipientPicker
                  recipients={recipients}
                  value={composeForm.toId}
                  onChange={(id) => setComposeForm((prev) => ({ ...prev, toId: id }))}
                  placeholder="Click to select a member"
                />
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Group</Label>
                <div className="flex flex-wrap gap-2">
                  {TARGET_OPTIONS.map((option) => (
                    <Button
                      key={option.value}
                      type="button"
                      size="sm"
                      variant={composeForm.target === option.value ? "default" : "outline"}
                      onClick={() =>
                        setComposeForm((prev) => ({ ...prev, target: option.value }))
                      }
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="compose-subject">Subject</Label>
              <Input
                id="compose-subject"
                placeholder="Message subject"
                value={composeForm.subject}
                onChange={(e) =>
                  setComposeForm((prev) => ({ ...prev, subject: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="compose-content">Message</Label>
              <Textarea
                id="compose-content"
                rows={6}
                placeholder="Write your message..."
                value={composeForm.content}
                onChange={(e) =>
                  setComposeForm((prev) => ({ ...prev, content: e.target.value }))
                }
              />
            </div>
            <div className="space-y-3">
              <div>
                <Label>Delivery method</Label>
                <p className="mt-1 text-sm text-muted-foreground">
                  Choose where the member will receive this message. You can select one or both.
                </p>
              </div>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3",
                  composeForm.sendMessage && "border-primary bg-primary/5"
                )}
              >
                <Checkbox
                  checked={composeForm.sendMessage}
                  onCheckedChange={(checked) =>
                    setComposeForm((prev) => ({ ...prev, sendMessage: checked === true }))
                  }
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-sm font-medium">Portal message</span>
                  <span className="block text-xs text-muted-foreground">
                    Appears in the member&apos;s Messages conversation on this website.
                  </span>
                </span>
              </label>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3",
                  composeForm.sendEmail && "border-primary bg-primary/5"
                )}
              >
                <Checkbox
                  checked={composeForm.sendEmail}
                  onCheckedChange={(checked) =>
                    setComposeForm((prev) => ({ ...prev, sendEmail: checked === true }))
                  }
                  className="mt-0.5"
                />
                <span>
                  <span className="block text-sm font-medium">Email</span>
                  <span className="block text-xs text-muted-foreground">
                    Sent to the member&apos;s registered email address.
                  </span>
                </span>
              </label>
              <p className="text-sm text-muted-foreground">
                {composeForm.sendMessage && composeForm.sendEmail
                  ? "This will send a portal message and an email."
                  : composeForm.sendMessage
                    ? "This will send a portal message only."
                    : composeForm.sendEmail
                      ? "This will send an email only."
                      : "Select at least one delivery method."}
              </p>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button onClick={handleSendMessage} disabled={!canSend || isSending}>
              {isSending ? "Sending..." : "Send"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={deleteDialogCopy.title}
        description={deleteDialogCopy.description}
        confirming={isDeleting}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  )
}
