"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, Mail, Send, Star } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import type { Message } from "@/lib/types"
import {
  isSentByCurrentUser,
  normalizeParticipantId,
  type MessageConversation,
} from "@/lib/message-conversations"

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function formatConversationTime(dateString: string) {
  const date = new Date(dateString)
  const now = new Date()
  const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
  if (diffHours < 1) return "Just now"
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
  })
}

function formatBubbleTime(dateString: string) {
  return new Date(dateString).toLocaleString("en-MY", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
}

type MessageConversationPanelProps = {
  conversations: MessageConversation[]
  selectedPartnerId: string | null
  currentUserId: string
  canReply: boolean
  isSending?: boolean
  emptyListLabel?: string
  emptyThreadLabel?: string
  onSelectConversation: (conversation: MessageConversation) => void
  onBack?: () => void
  onSendReply?: (content: string) => Promise<boolean> | boolean
  onToggleStar?: (message: Message) => void
}

export function MessageConversationPanel({
  conversations,
  selectedPartnerId,
  currentUserId,
  canReply,
  isSending = false,
  emptyListLabel = "No conversations yet.",
  emptyThreadLabel = "Select a conversation to view the messages.",
  onSelectConversation,
  onBack,
  onSendReply,
  onToggleStar,
}: MessageConversationPanelProps) {
  const [reply, setReply] = useState("")
  const threadEndRef = useRef<HTMLDivElement>(null)
  const selectedKey = selectedPartnerId
    ? normalizeParticipantId(selectedPartnerId)
    : null
  const selectedConversation =
    conversations.find(
      (conversation) => normalizeParticipantId(conversation.partnerId) === selectedKey
    ) ?? null

  useEffect(() => {
    setReply("")
  }, [selectedPartnerId])

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: "end" })
  }, [selectedConversation?.messages.length, selectedPartnerId])

  const handleSend = async () => {
    if (!onSendReply || !reply.trim() || isSending) return
    const sent = await onSendReply(reply.trim())
    if (sent) setReply("")
  }

  return (
    <div className="grid min-h-[520px] overflow-hidden rounded-xl border bg-card lg:grid-cols-[minmax(240px,320px)_1fr]">
      <div
        className={cn(
          "border-b lg:border-b-0 lg:border-r",
          selectedConversation ? "hidden lg:block" : "block"
        )}
      >
        {conversations.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center px-6 py-12 text-center text-muted-foreground">
            <Mail className="mb-3 h-10 w-10 opacity-40" />
            <p>{emptyListLabel}</p>
          </div>
        ) : (
          <div className="max-h-[640px] overflow-y-auto">
            {conversations.map((conversation) => {
              const isSelected =
                selectedKey !== null &&
                normalizeParticipantId(conversation.partnerId) === selectedKey
              const previewPrefix = isSentByCurrentUser(
                conversation.lastMessage,
                currentUserId
              )
                ? "You: "
                : ""

              return (
                <button
                  key={conversation.partnerId}
                  type="button"
                  onClick={() => onSelectConversation(conversation)}
                  className={cn(
                    "flex w-full items-start gap-3 border-b px-4 py-3 text-left transition-colors hover:bg-muted/50",
                    isSelected && "bg-muted",
                    conversation.unreadCount > 0 && "bg-primary/5"
                  )}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarFallback className="text-xs">
                      {getInitials(conversation.partnerName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          "truncate text-sm",
                          conversation.unreadCount > 0
                            ? "font-semibold"
                            : "font-medium"
                        )}
                      >
                        {conversation.partnerName}
                      </p>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatConversationTime(conversation.lastMessage.date)}
                      </span>
                    </div>
                    <p className="truncate text-sm text-muted-foreground">
                      {previewPrefix}
                      {conversation.lastMessage.content}
                    </p>
                  </div>
                  {conversation.unreadCount > 0 && (
                    <Badge className="mt-1 h-5 min-w-5 justify-center px-1.5">
                      {conversation.unreadCount}
                    </Badge>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>

      <div className={cn("flex min-h-[520px] flex-col", selectedConversation ? "flex" : "hidden lg:flex")}>
        {selectedConversation ? (
          <>
            <div className="flex items-center gap-3 border-b px-4 py-3">
              {onBack ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="lg:hidden"
                  onClick={onBack}
                >
                  <ArrowLeft className="mr-1 h-4 w-4" />
                  Back
                </Button>
              ) : null}
              <Avatar className="h-9 w-9">
                <AvatarFallback className="text-xs">
                  {getInitials(selectedConversation.partnerName)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {selectedConversation.partnerName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {selectedConversation.partnerInstitution || "Conversation"}
                </p>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-muted/20 px-4 py-4">
              {selectedConversation.messages.map((message) => {
                const sent = isSentByCurrentUser(message, currentUserId)
                return (
                  <div
                    key={message.id}
                    data-message-side={sent ? "sent" : "received"}
                    className={cn("flex", sent ? "justify-end" : "justify-start")}
                  >
                    <div
                      className={cn(
                        "max-w-[80%] rounded-2xl px-3.5 py-2.5 shadow-sm",
                        sent
                          ? "rounded-br-md bg-primary text-primary-foreground"
                          : "rounded-bl-md border bg-background"
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-3">
                        <p
                          className={cn(
                            "text-xs font-medium",
                            sent
                              ? "text-primary-foreground/80"
                              : "text-muted-foreground"
                          )}
                        >
                          {sent ? "You" : message.fromName}
                        </p>
                        {!sent && onToggleStar ? (
                          <button
                            type="button"
                            onClick={() => onToggleStar(message)}
                            className={cn(
                              "text-muted-foreground hover:text-amber-500",
                              message.starred && "text-amber-500"
                            )}
                            aria-label={message.starred ? "Unstar message" : "Star message"}
                          >
                            <Star
                              className={cn(
                                "h-3.5 w-3.5",
                                message.starred && "fill-amber-500"
                              )}
                            />
                          </button>
                        ) : null}
                      </div>
                      <p className="text-sm font-medium">{message.subject}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
                        {message.content}
                      </p>
                      <p
                        className={cn(
                          "mt-2 text-[11px]",
                          sent
                            ? "text-primary-foreground/70"
                            : "text-muted-foreground"
                        )}
                      >
                        {formatBubbleTime(message.date)}
                      </p>
                    </div>
                  </div>
                )
              })}
              <div ref={threadEndRef} />
            </div>

            {canReply && onSendReply ? (
              <div className="border-t p-3">
                <div className="flex items-end gap-2">
                  <Textarea
                    value={reply}
                    onChange={(event) => setReply(event.target.value)}
                    placeholder="Write a reply..."
                    rows={2}
                    className="min-h-[64px] resize-none"
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault()
                        void handleSend()
                      }
                    }}
                  />
                  <Button
                    onClick={() => void handleSend()}
                    disabled={isSending || !reply.trim()}
                    className="shrink-0"
                  >
                    <Send className="mr-2 h-4 w-4" />
                    {isSending ? "Sending..." : "Send"}
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center text-muted-foreground">
            <Mail className="mb-3 h-12 w-12 opacity-40" />
            <p className="font-medium">Select a conversation</p>
            <p className="mt-1 text-sm">{emptyThreadLabel}</p>
          </div>
        )}
      </div>
    </div>
  )
}
