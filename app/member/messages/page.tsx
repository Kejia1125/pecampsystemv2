"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RecipientPicker } from "@/components/recipient-picker"
import { LoadingState } from "@/components/loading-state"
import { MessageConversationPanel } from "@/components/message-conversation"
import type { Message } from "@/lib/types"
import {
  buildMessageConversations,
  conversationMatchesSearch,
  isSentByCurrentUser,
  mergeMessageRecords,
  conversationKey,
  normalizeParticipantId,
  replySubject,
} from "@/lib/message-conversations"
import { Mail, Inbox, Send, Plus } from "lucide-react"
import { toast } from "sonner"
import { SearchBar } from "@/components/search-bar"
import { PortalPageHeader } from "@/components/portal-page-header"
import { PortalStatCard } from "@/components/portal-stat-card"
import { useMemberProfile } from "@/components/member-profile-provider"
import { LIVE_UPDATE_INTERVAL_MS } from "@/lib/session-timeout"

type Recipient = {
  id: string
  name: string
  icPassport?: string
  applicationId?: string
  certificateNumber?: string | null
  institution?: string
  role: "admin" | "member"
}

function MemberMessagesPageContent() {
  const searchParams = useSearchParams()
  const { profile, isLoading: isProfileLoading } = useMemberProfile()
  const hasFullAccess = profile?.hasFullAccess !== false
  const [inbox, setInbox] = useState<Message[]>([])
  const [sent, setSent] = useState<Message[]>([])
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") ?? "")
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(null)
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null)
  const [composeOpen, setComposeOpen] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [isReplying, setIsReplying] = useState(false)
  const [composeForm, setComposeForm] = useState({
    toId: "",
    subject: "",
    content: "",
  })

  const loadMessages = useCallback(async (showError = false) => {
    try {
      const res = await fetch("/api/member/messages")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load messages")
      setInbox(data.inbox)
      setSent(data.sent)
    } catch (err) {
      if (showError) {
        toast.error(err instanceof Error ? err.message : "Failed to load messages")
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  const loadRecipients = useCallback(async () => {
    try {
      const res = await fetch("/api/member/messages/recipients")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load recipients")
      setRecipients(data.recipients)
    } catch {
      setRecipients([])
    }
  }, [])

  useEffect(() => {
    loadMessages(true)
    loadRecipients()
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadMessages(false)
      }
    }, LIVE_UPDATE_INTERVAL_MS)
    const refreshOnFocus = () => {
      void loadMessages(false)
    }
    window.addEventListener("focus", refreshOnFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener("focus", refreshOnFocus)
    }
  }, [loadMessages, loadRecipients])

  useEffect(() => {
    const to = searchParams.get("to")
    if (!to) return
    setComposeForm((prev) => ({ ...prev, toId: to }))
    setComposeOpen(true)
  }, [searchParams])

  const currentUserId =
    profile?.icPassport || sent[0]?.from || inbox[0]?.to || ""
  const conversations = buildMessageConversations(
    mergeMessageRecords(inbox, sent),
    currentUserId
  )
  const filteredConversations = conversations.filter((conversation) =>
    conversationMatchesSearch(conversation, searchQuery)
  )
  const selectedConversation =
    conversations.find(
      (conversation) => conversation.conversationId === selectedConversationId
    ) ?? null

  const unreadCount = inbox.filter((m) => !m.read).length

  const updateMessage = (updated: Message) => {
    setInbox((prev) =>
      prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
    )
    setSent((prev) =>
      prev.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
    )
  }

  const handleSelectConversation = async (
    partnerId: string,
    messages: Message[],
    conversationId?: string
  ) => {
    setSelectedPartnerId(partnerId)
    setSelectedConversationId(conversationId ?? conversationKey(partnerId, messages[0]?.subject ?? "Message"))
    const unreadReceived = messages.filter(
      (message) => !message.read && !isSentByCurrentUser(message, currentUserId)
    )

    await Promise.all(
      unreadReceived.map(async (message) => {
        try {
          const res = await fetch(`/api/member/messages/${message.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ read: true }),
          })
          const data = await res.json()
          if (res.ok) updateMessage(data)
        } catch {
          // Non-blocking
        }
      })
    )
  }

  const handleToggleStar = async (message: Message) => {
    try {
      const res = await fetch(`/api/member/messages/${message.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ starred: !message.starred }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update message")
      updateMessage(data)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update message")
    }
  }

  const handleSendConversationReply = async (content: string) => {
    if (!selectedConversation) return false

    setIsReplying(true)
    try {
      const res = await fetch("/api/member/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toId: selectedConversation.partnerId,
          subject: replySubject(selectedConversation.topicSubject),
          content,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to send message")
      setSent((prev) => [data, ...prev])
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send message")
      return false
    } finally {
      setIsReplying(false)
    }
  }

  const handleSendMessage = async () => {
    if (!composeForm.toId || !composeForm.subject.trim() || !composeForm.content.trim()) {
      toast.error("Please fill in all fields")
      return
    }

    const payload = composeForm
    setComposeForm({ toId: "", subject: "", content: "" })
    setComposeOpen(false)
    setSelectedPartnerId(payload.toId)
    setSelectedConversationId(conversationKey(payload.toId, payload.subject))
    const optimistic: Message = {
      id: `temp-${Date.now()}`,
      from: currentUserId,
      fromName: profile?.fullName ?? "You",
      to: payload.toId,
      toName: recipients.find((item) => item.id === payload.toId)?.name ?? "Recipient",
      subject: payload.subject,
      content: payload.content,
      date: new Date().toISOString(),
      read: true,
      starred: false,
    }
    setSent((prev) => [optimistic, ...prev])
    setIsSending(true)
    try {
      const res = await fetch("/api/member/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to send message")

      setSent((prev) => [data, ...prev.filter((item) => item.id !== optimistic.id)])
    } catch (err) {
      setSent((prev) => prev.filter((item) => item.id !== optimistic.id))
      toast.error(err instanceof Error ? err.message : "Failed to send message")
    } finally {
      setIsSending(false)
    }
  }

  const handleEditMessage = async (message: Message, content: string) => {
    try {
      const res = await fetch(`/api/member/messages/${message.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to edit message")
      updateMessage(data)
      toast.success("Message updated")
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to edit message")
      return false
    }
  }

  if (isLoading || isProfileLoading) {
    return (
      <LoadingState message="Loading messages..." />
    )
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Messages"
        description={
          hasFullAccess
            ? "Send and receive messages with members and PECAMP Admin."
            : "Read your previous messages."
        }
        actions={
          hasFullAccess ? (
            <Button onClick={() => setComposeOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Compose
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <PortalStatCard
          title="Conversations"
          value={conversations.length}
          icon={Inbox}
          iconClassName="bg-primary/10 text-primary"
        />
        <PortalStatCard
          title="Unread"
          value={unreadCount}
          icon={Mail}
          iconClassName="bg-amber-500/10 text-amber-600"
        />
        <PortalStatCard
          title="Sent"
          value={sent.length}
          icon={Send}
          iconClassName="bg-blue-500/10 text-blue-600"
        />
      </div>

      <Card>
        <CardHeader className="space-y-4 pb-3">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <Inbox className="h-5 w-5" />
              Conversations
            </CardTitle>
            <SearchBar
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search conversations..."
              className="sm:w-[360px]"
            />
          </div>
        </CardHeader>
        <CardContent>
          <MessageConversationPanel
            conversations={filteredConversations}
            selectedPartnerId={selectedPartnerId}
            selectedConversationId={selectedConversationId}
            currentUserId={currentUserId}
            viewerRole="member"
            canReply={hasFullAccess}
            isSending={isReplying}
            emptyListLabel="No conversations found."
            emptyThreadLabel="Choose a conversation to view the messages."
            onSelectConversation={(conversation) =>
              void handleSelectConversation(
                conversation.partnerId,
                conversation.messages,
                conversation.conversationId
              )
            }
            onBack={() => {
              setSelectedPartnerId(null)
              setSelectedConversationId(null)
            }}
            onSendReply={handleSendConversationReply}
            onToggleStar={(message) => void handleToggleStar(message)}
            onEditMessage={handleEditMessage}
          />
        </CardContent>
      </Card>

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Compose Message</DialogTitle>
            <DialogDescription>
              Click the recipient field to choose a member or PECAMP Admin, then write your message
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Recipient</Label>
              <RecipientPicker
                recipients={recipients}
                value={composeForm.toId}
                onChange={(id) => setComposeForm((prev) => ({ ...prev, toId: id }))}
                placeholder="Click to select a recipient"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                placeholder="Message subject"
                value={composeForm.subject}
                onChange={(e) =>
                  setComposeForm((prev) => ({ ...prev, subject: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="content">Message</Label>
              <Textarea
                id="content"
                placeholder="Write your message..."
                rows={6}
                value={composeForm.content}
                onChange={(e) =>
                  setComposeForm((prev) => ({ ...prev, content: e.target.value }))
                }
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
              onClick={handleSendMessage}
              disabled={
                isSending ||
                !composeForm.toId ||
                !composeForm.subject.trim() ||
                !composeForm.content.trim()
              }
            >
              {isSending ? "Sending..." : "Send Message"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function MemberMessagesPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-muted-foreground">
          Loading messages...
        </div>
      }
    >
      <MemberMessagesPageContent />
    </Suspense>
  )
}
