"use client"

import * as React from "react"
import Link from "next/link"
import {
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileText,
  Megaphone,
  MessageSquare,
  RefreshCw,
  UserPlus,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { cn } from "@/lib/utils"
import type { PortalNotification } from "@/lib/types"
import { formatNotificationTime } from "@/lib/notification-format"
import { LIVE_UPDATE_INTERVAL_MS } from "@/lib/session-timeout"

interface NotificationBellProps {
  portalType: "admin" | "member"
}

function getNotificationIcon(type: string) {
  switch (type) {
    case "announcement":
      return Megaphone
    case "new_message":
      return MessageSquare
    case "forum_post":
      return MessageSquare
    case "event_application":
    case "event_application_update":
    case "event_registration":
      return CalendarDays
    case "organisation_review":
      return Building2
    case "renewal_request":
    case "renewal_submitted":
    case "renewal_verified":
      return RefreshCw
    case "renewal_rejected":
    case "payment_rejected":
    case "membership_rejected":
      return XCircle
    case "payment_verified":
      return CreditCard
    case "membership_approved":
    case "certificate_issued":
      return CheckCircle2
    case "new_application":
      return UserPlus
    default:
      return FileText
  }
}

export function NotificationBell({ portalType }: NotificationBellProps) {
  const [open, setOpen] = React.useState(false)
  const [notifications, setNotifications] = React.useState<PortalNotification[]>([])
  const [unreadCount, setUnreadCount] = React.useState(0)
  const [isLoading, setIsLoading] = React.useState(false)

  const apiBase =
    portalType === "admin" ? "/api/admin/notifications" : "/api/member/notifications"

  const loadNotifications = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const res = await fetch(apiBase)
      const data = await res.json()
      if (res.ok) {
        setNotifications(data.notifications ?? [])
        setUnreadCount(data.unreadCount ?? 0)
      }
    } catch {
      // Keep existing list on transient errors
    } finally {
      setIsLoading(false)
    }
  }, [apiBase])

  React.useEffect(() => {
    loadNotifications()
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadNotifications()
      }
    }, LIVE_UPDATE_INTERVAL_MS)
    const refreshOnFocus = () => {
      void loadNotifications()
    }
    window.addEventListener("focus", refreshOnFocus)
    document.addEventListener("visibilitychange", refreshOnFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener("focus", refreshOnFocus)
      document.removeEventListener("visibilitychange", refreshOnFocus)
    }
  }, [loadNotifications])

  React.useEffect(() => {
    if (open) loadNotifications()
  }, [open, loadNotifications])

  const markRead = async (notificationId: string) => {
    await fetch(apiBase, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId }),
    })
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
    )
    setUnreadCount((prev) => Math.max(0, prev - 1))
  }

  const markAllRead = async () => {
    await fetch(apiBase, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    })
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
    setUnreadCount(0)
  }

  const handleNotificationClick = async (notification: PortalNotification) => {
    if (!notification.read) {
      await markRead(notification.id)
    }
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative text-white hover:bg-white/10 hover:text-white"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
          <span className="sr-only">Notifications</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl p-0 shadow-lg"
        align="end"
        sideOffset={8}
      >
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">
              {unreadCount > 0
                ? `${unreadCount} unread`
                : "You are up to date"}
            </p>
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 shrink-0 px-2 text-xs"
              onClick={markAllRead}
            >
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[min(28rem,calc(100vh-8rem))] overflow-y-auto">
          {isLoading && notifications.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              Loading notifications...
            </p>
          ) : notifications.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm font-medium">No notifications yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Updates about announcements, messages, payments, and applications will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((notification) => {
                const Icon = getNotificationIcon(notification.type)
                const content = (
                  <div
                    className={cn(
                      "flex gap-3 px-4 py-3 transition-colors hover:bg-muted/60",
                      !notification.read && "bg-primary/5"
                    )}
                  >
                    <div
                      className={cn(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
                        notification.read
                          ? "bg-muted text-muted-foreground"
                          : "bg-primary/10 text-primary"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={cn(
                            "text-sm leading-5",
                            notification.read ? "font-medium" : "font-semibold"
                          )}
                        >
                          {notification.title}
                        </p>
                        {!notification.read && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        {notification.message}
                      </p>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">
                        {formatNotificationTime(notification.createdAt)}
                      </p>
                    </div>
                  </div>
                )

                if (notification.href) {
                  return (
                    <Link
                      key={notification.id}
                      href={notification.href}
                      onClick={() => handleNotificationClick(notification)}
                    >
                      {content}
                    </Link>
                  )
                }

                return (
                  <button
                    key={notification.id}
                    type="button"
                    className="w-full text-left"
                    onClick={() => handleNotificationClick(notification)}
                  >
                    {content}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
