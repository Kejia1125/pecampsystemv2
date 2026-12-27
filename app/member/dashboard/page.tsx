"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useMemberProfile } from "@/components/member-profile-provider"
import { PortalPageHeader } from "@/components/portal-page-header"
import { PortalStatCard } from "@/components/portal-stat-card"
import { cn } from "@/lib/utils"
import {
  formatMemberDate,
  getDaysUntilExpiry,
} from "@/lib/member-profile"
import {
  Calendar,
  CalendarCheck,
  CalendarPlus,
  ArrowRight,
  Clock,
  Bell,
  User,
  CreditCard,
  CheckCircle,
  RefreshCw,
  MessageSquare,
  Mail,
  Mic,
  HandHeart,
  ThumbsUp,
  Award,
  Megaphone,
  LayoutGrid,
  Activity,
  Shield,
  type LucideIcon,
} from "lucide-react"
import { isAnnouncementHighlighted } from "@/lib/announcement-display"
import type { ForumPost, Announcement } from "@/lib/types"
import type { RegistrationMembershipType } from "@/lib/membership-config"
import {
  getMemberActivityTypeLabel,
  type MemberActivityRecord,
  type MemberActivityType,
  type MemberEngagementRecord,
} from "@/lib/member-engagement-types"

const MEMBERSHIP_TYPE_SHORT: Record<RegistrationMembershipType, string> = {
  lifetime: "Lifetime",
  ordinary: "Ordinary",
  student: "Student",
  organisation: "Organisation",
  fellowship: "Fellowship",
}

const ACTIVITY_STYLES: Record<
  MemberActivityType,
  { icon: LucideIcon; iconClassName: string }
> = {
  attended: {
    icon: CalendarCheck,
    iconClassName: "bg-emerald-500/10 text-emerald-600",
  },
  organised: {
    icon: CalendarPlus,
    iconClassName: "bg-sky-500/10 text-sky-600",
  },
  speaker: {
    icon: Mic,
    iconClassName: "bg-violet-500/10 text-violet-600",
  },
  volunteer: {
    icon: HandHeart,
    iconClassName: "bg-amber-500/10 text-amber-600",
  },
  forum_thread: {
    icon: MessageSquare,
    iconClassName: "bg-blue-500/10 text-blue-600",
  },
  forum_reply: {
    icon: MessageSquare,
    iconClassName: "bg-blue-500/10 text-blue-600",
  },
  message: {
    icon: Mail,
    iconClassName: "bg-slate-500/10 text-slate-600",
  },
}

function activityStatusClass(status: string) {
  const value = status.toLowerCase()
  if (["approved", "registered", "completed", "sent", "published"].includes(value)) {
    return "border-emerald-500/30 bg-emerald-500/10 text-emerald-700"
  }
  if (["pending", "pending_verification"].includes(value)) {
    return "border-amber-500/30 bg-amber-500/10 text-amber-700"
  }
  if (["rejected", "cancelled"].includes(value)) {
    return "border-red-500/30 bg-red-500/10 text-red-700"
  }
  return ""
}

function EngagementMetric({
  label,
  value,
  icon: Icon,
  iconClassName,
  cardClassName,
  href,
}: {
  label: string
  value: number
  icon: LucideIcon
  iconClassName: string
  cardClassName: string
  href?: string
}) {
  const card = (
    <div
      className={cn(
        "rounded-xl border p-4 transition-all",
        cardClassName,
        href && "hover:-translate-y-0.5 hover:shadow-sm"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight">{value}</p>
        </div>
        <div className={cn("rounded-xl p-2.5 shadow-sm", iconClassName)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  )

  if (!href) return card

  return (
    <Link href={href} className="block">
      {card}
    </Link>
  )
}

function MemberQuickAction({
  href,
  title,
  description,
  icon: Icon,
  iconClassName,
}: {
  href: string
  title: string
  description: string
  icon: LucideIcon
  iconClassName: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex h-full items-start gap-3 rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/30 hover:bg-muted/40"
      )}
    >
      <div className={cn("rounded-lg p-2.5", iconClassName)}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-medium leading-snug">{title}</p>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}

export default function MemberDashboard() {
  const { profile, isLoading, error } = useMemberProfile()
  const [registeredEventCount, setRegisteredEventCount] = useState(0)
  const [recentForumThreads, setRecentForumThreads] = useState<ForumPost[]>([])
  const [recentAnnouncements, setRecentAnnouncements] = useState<Announcement[]>([])
  const [engagement, setEngagement] = useState<
    (MemberEngagementRecord & { participation?: MemberActivityRecord[] }) | null
  >(null)

  const loadForumThreads = async () => {
    try {
      const res = await fetch("/api/member/forum/threads")
      const data = await res.json()
      if (res.ok) {
        const threads = (data.threads as ForumPost[])
          .sort((a, b) => {
            if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1
            return new Date(b.date).getTime() - new Date(a.date).getTime()
          })
          .slice(0, 4)
        setRecentForumThreads(threads)
      }
    } catch {
      setRecentForumThreads([])
    }
  }

  useEffect(() => {
    loadForumThreads()
    const interval = setInterval(loadForumThreads, 5000)
    return () => clearInterval(interval)
  }, [])

  const loadAnnouncements = async () => {
    try {
      const res = await fetch("/api/member/announcements")
      const data = await res.json()
      if (res.ok) {
        setRecentAnnouncements((data.announcements as Announcement[]).slice(0, 3))
      }
    } catch {
      setRecentAnnouncements([])
    }
  }

  useEffect(() => {
    loadAnnouncements()
    const interval = setInterval(loadAnnouncements, 5000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadEngagement() {
      try {
        const res = await fetch("/api/member/engagement")
        const data = await res.json()
        if (!cancelled && res.ok) {
          setEngagement(data)
          setRegisteredEventCount(data.eventsAttended ?? 0)
        }
      } catch {
        if (!cancelled) setEngagement(null)
      }
    }

    void loadEngagement()
    return () => {
      cancelled = true
    }
  }, [])

  const formatForumDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60))
    if (diffHours < 1) return "Just now"
    if (diffHours < 24) return `${diffHours}h ago`
    const diffDays = Math.floor(diffHours / 24)
    if (diffDays < 7) return `${diffDays}d ago`
    return date.toLocaleDateString("en-MY", { day: "numeric", month: "short" })
  }

  const membershipDaysLeft = profile?.expiryDate
    ? getDaysUntilExpiry(profile.expiryDate)
    : null
  const eventsAttended = engagement?.eventsAttended ?? registeredEventCount
  const eventsOrganised = engagement?.eventsOrganised ?? 0
  const speakerCount = engagement?.speakerCount ?? 0
  const volunteerCount = engagement?.volunteerCount ?? 0
  const forumPosts = (engagement?.forumThreads ?? 0) + (engagement?.forumReplies ?? 0)
  const messagesSent = engagement?.messagesSent ?? 0
  const totalActivities = engagement?.totalActivities ?? 0
  const recentParticipation = (engagement?.participation ?? []).slice(0, 4)
  const engagementMix = [
    { label: "Attended", value: eventsAttended, className: "bg-emerald-500" },
    { label: "Organised", value: eventsOrganised, className: "bg-sky-500" },
    { label: "Speaker", value: speakerCount, className: "bg-violet-500" },
    { label: "Volunteer", value: volunteerCount, className: "bg-amber-500" },
    { label: "Forum", value: forumPosts, className: "bg-blue-500" },
    { label: "Messages", value: messagesSent, className: "bg-slate-400" },
  ]
  const mixTotal = engagementMix.reduce((sum, item) => sum + item.value, 0)

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {error ?? "Unable to load your profile."}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Member Dashboard"
        description={`Welcome back, ${profile.fullName.split(" ")[0]}. Overview of your membership, payments, events, and updates.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href="/member/profile">View Profile</Link>
            </Button>
            {profile.hasFullAccess ? (
              <Button asChild>
                <Link href="/member/events">
                  <Calendar className="mr-2 h-4 w-4" />
                  Browse Events
                </Link>
              </Button>
            ) : profile.canRenew ? (
              <Button asChild>
                <Link href="/member/renew">
                  <RefreshCw className="mr-2 h-4 w-4" />
                  Renew Membership
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {profile.hasPendingRenewal && (
        <Alert className="border-green-500/50 bg-green-500/10">
          <CheckCircle className="h-4 w-4 text-green-600" />
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span>
              <span className="font-medium text-foreground">
                Your renewal application has been submitted
              </span>{" "}
              and is pending payment verification
              {profile.pendingRenewalId ? ` (Ref: ${profile.pendingRenewalId})` : ""}.
              We will notify you once it has been reviewed.
            </span>
            {profile.pendingRenewalId && (
              <Button asChild size="sm" variant="outline" className="shrink-0">
                <Link
                  href={`/member/renew/confirmation?renewalId=${profile.pendingRenewalId}`}
                >
                  View submission
                </Link>
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <PortalStatCard
          title="Events Registered"
          value={registeredEventCount}
          icon={Calendar}
          iconClassName="bg-emerald-500/10 text-emerald-600"
          href="/member/events"
        />
        <PortalStatCard
          title="Days Until Renewal"
          value={profile.isLifetime ? "∞" : membershipDaysLeft ?? "—"}
          icon={Clock}
          iconClassName="bg-sky-500/10 text-sky-600"
        />
        <PortalStatCard
          title="Membership Type"
          value={MEMBERSHIP_TYPE_SHORT[profile.membershipType] ?? profile.membershipLabel}
          icon={Award}
          iconClassName="bg-emerald-500/10 text-emerald-600"
          href="/member/profile"
        />
        <PortalStatCard
          title="Membership"
          value={profile.status.charAt(0).toUpperCase() + profile.status.slice(1)}
          icon={User}
          iconClassName={
            profile.status === "active"
              ? "bg-emerald-500/10 text-emerald-600"
              : "bg-amber-500/10 text-amber-600"
          }
        />
      </div>

      <Card className="overflow-hidden border-emerald-100 dark:border-emerald-900/60">
        <CardHeader className="space-y-4 bg-gradient-to-r from-emerald-50 via-sky-50 to-amber-50 dark:from-emerald-950/50 dark:via-sky-950/40 dark:to-amber-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <span className="rounded-lg bg-emerald-500/15 p-2 text-emerald-700 dark:text-emerald-300">
                  <Activity className="h-5 w-5" />
                </span>
                Personal Engagement
              </CardTitle>
              <p className="mt-2 text-sm text-muted-foreground">
                Your event participation and community activity.
              </p>
            </div>
            <Button variant="outline" size="sm" className="bg-background/80" asChild>
              <Link href="/member/events?tab=history">
                View history
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,180px)_1fr] sm:items-center">
            <div className="rounded-xl border border-white/70 bg-background/80 px-4 py-3 shadow-sm dark:border-white/10">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Total activities
              </p>
              <p className="mt-1 text-4xl font-bold tracking-tight text-emerald-700 dark:text-emerald-300">
                {totalActivities}
              </p>
            </div>
            <div className="space-y-2">
              <div className="flex h-2.5 overflow-hidden rounded-full bg-background/80">
                {mixTotal === 0 ? (
                  <div className="h-full w-full bg-muted" />
                ) : (
                  engagementMix
                    .filter((item) => item.value > 0)
                    .map((item) => (
                      <div
                        key={item.label}
                        className={item.className}
                        style={{ width: `${(item.value / mixTotal) * 100}%` }}
                        title={`${item.label}: ${item.value}`}
                      />
                    ))
                )}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {engagementMix.map((item) => (
                  <span key={item.label} className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", item.className)} />
                    {item.label} {item.value}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5 pt-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <EngagementMetric
              label="Events attended"
              value={eventsAttended}
              icon={CalendarCheck}
              iconClassName="bg-emerald-500 text-white"
              cardClassName="border-emerald-100 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/20"
              href="/member/events?tab=history"
            />
            <EngagementMetric
              label="Events organised"
              value={eventsOrganised}
              icon={CalendarPlus}
              iconClassName="bg-sky-500 text-white"
              cardClassName="border-sky-100 bg-sky-50/70 dark:border-sky-900/50 dark:bg-sky-950/20"
              href="/member/events?tab=history"
            />
            <EngagementMetric
              label="Speaker roles"
              value={speakerCount}
              icon={Mic}
              iconClassName="bg-violet-500 text-white"
              cardClassName="border-violet-100 bg-violet-50/70 dark:border-violet-900/50 dark:bg-violet-950/20"
              href="/member/events?tab=history"
            />
            <EngagementMetric
              label="Volunteer roles"
              value={volunteerCount}
              icon={HandHeart}
              iconClassName="bg-amber-500 text-white"
              cardClassName="border-amber-100 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-950/20"
              href="/member/events?tab=history"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <EngagementMetric
              label="Forum posts"
              value={forumPosts}
              icon={MessageSquare}
              iconClassName="bg-blue-500 text-white"
              cardClassName="border-blue-100 bg-blue-50/70 dark:border-blue-900/50 dark:bg-blue-950/20"
              href="/member/forums"
            />
            <EngagementMetric
              label="Messages sent"
              value={messagesSent}
              icon={Mail}
              iconClassName="bg-slate-600 text-white"
              cardClassName="border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/30"
              href="/member/messages"
            />
          </div>
          <div>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-medium">Recent participation</p>
              <p className="text-xs text-muted-foreground">
                {recentParticipation.length > 0
                  ? `${engagement?.participation?.length ?? recentParticipation.length} records`
                  : "No records yet"}
              </p>
            </div>
            {recentParticipation.length === 0 ? (
              <div className="flex flex-col items-center rounded-xl border border-dashed bg-muted/20 px-4 py-8 text-center">
                <div className="rounded-full bg-emerald-500/10 p-3 text-emerald-600">
                  <CalendarCheck className="h-6 w-6" />
                </div>
                <p className="mt-3 font-medium">No participation history yet</p>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  Register for an event, apply as a speaker or volunteer, or join a forum discussion to start your record.
                </p>
                {profile.hasFullAccess ? (
                  <Button className="mt-4" size="sm" asChild>
                    <Link href="/member/events">Browse Events</Link>
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="space-y-2">
                {recentParticipation.map((activity) => {
                  const style = ACTIVITY_STYLES[activity.type]
                  const Icon = style.icon
                  return (
                    <div
                      key={`${activity.type}-${activity.id}`}
                      className="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/30"
                    >
                      <div className={cn("rounded-xl p-2.5", style.iconClassName)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{activity.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {getMemberActivityTypeLabel(activity.type)}
                          {activity.date
                            ? ` · ${new Date(activity.date).toLocaleDateString("en-MY", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })}`
                            : ""}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={cn("capitalize shrink-0", activityStatusClass(activity.status))}
                      >
                        {activity.status.replaceAll("_", " ")}
                      </Badge>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-sky-100 dark:border-sky-900/60">
        <CardHeader className="space-y-1 bg-gradient-to-r from-sky-50 via-emerald-50 to-amber-50 dark:from-sky-950/50 dark:via-emerald-950/40 dark:to-amber-950/30">
          <CardTitle className="flex items-center gap-2">
            <LayoutGrid className="h-5 w-5" />
            Quick Actions
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Jump to your membership, payments, events, and communication.
          </p>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MemberQuickAction
              href="/member/certificates"
              title="View certificate"
              description="Open and download your membership certificate."
              icon={Award}
              iconClassName="bg-emerald-500/10 text-emerald-600"
            />
            <MemberQuickAction
              href="/member/payment"
              title="Payment records"
              description="Check membership fees and download receipts."
              icon={CreditCard}
              iconClassName="bg-amber-500/10 text-amber-600"
            />
            <MemberQuickAction
              href="/member/events"
              title="Browse events"
              description={
                profile.hasFullAccess
                  ? "Register for upcoming PECAMP events."
                  : "View the event list. Register and apply after you renew."
              }
              icon={Calendar}
              iconClassName="bg-blue-500/10 text-blue-600"
            />
            <MemberQuickAction
              href="/member/messages"
              title="Messages"
              description={
                profile.hasFullAccess
                  ? "Read and send messages in the member portal."
                  : "Read your previous messages."
              }
              icon={MessageSquare}
              iconClassName="bg-violet-500/10 text-violet-600"
            />
            <MemberQuickAction
              href="/member/forums"
              title="Forums"
              description={
                profile.hasFullAccess
                  ? "Join discussions with other members."
                  : "Read past member discussions."
              }
              icon={MessageSquare}
              iconClassName="bg-sky-500/10 text-sky-600"
            />
            <MemberQuickAction
              href="/member/announcements"
              title="Announcements"
              description="Read the latest PECAMP notices."
              icon={Megaphone}
              iconClassName="bg-orange-500/10 text-orange-600"
            />
            {!profile.isLifetime ? (
              <MemberQuickAction
                href="/member/renew"
                title="Renew membership"
                description="Extend your annual membership."
                icon={RefreshCw}
                iconClassName="bg-emerald-500/10 text-emerald-600"
              />
            ) : null}
            <MemberQuickAction
              href="/member/profile"
              title="Profile"
              description="Update your member details and password."
              icon={User}
              iconClassName="bg-slate-500/10 text-slate-600"
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-semibold">Membership Status</h3>
              <p className="text-sm text-muted-foreground">
                {profile.status === "inactive"
                  ? "Your membership is inactive. You can still renew and view historical records."
                  : profile.status === "expired"
                  ? `Your ${profile.membershipLabel} expired on ${formatMemberDate(profile.expiryDate)}. Renew to restore full access.`
                  : profile.isLifetime
                  ? `You have ${profile.membershipLabel} with no expiry date.`
                  : profile.expiryDate
                  ? `Your ${profile.membershipLabel} expires on ${formatMemberDate(profile.expiryDate)}.`
                  : "Your membership expiry date is not available yet."}
              </p>
            </div>
            <div className="flex items-center gap-4">
              {!profile.isLifetime && membershipDaysLeft !== null && (
                <div className="text-right">
                  <p className="text-2xl font-bold text-primary">{membershipDaysLeft}</p>
                  <p className="text-sm text-muted-foreground">days remaining</p>
                </div>
              )}
              {!profile.isLifetime && (
                <Button asChild>
                  <Link href="/member/renew">
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Renew Membership
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Announcements</CardTitle>
            <Button variant="ghost" size="icon" className="relative" asChild>
              <Link href="/member/announcements">
                <Bell className="h-5 w-5" />
                <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {recentAnnouncements.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No announcements yet
                </p>
              ) : (
              recentAnnouncements.map((announcement) => (
                <Link
                  key={announcement.id}
                  href={`/member/announcements?id=${announcement.id}`}
                  className="block rounded-lg border border-border p-4 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center gap-2">
                    <Badge
                      className={
                        announcement.priority === "urgent"
                          ? "bg-red-500/15 text-red-500"
                          : announcement.priority === "important"
                          ? "bg-amber-500/15 text-amber-500"
                          : "bg-muted text-muted-foreground"
                      }
                    >
                      {announcement.priority}
                    </Badge>
                    {isAnnouncementHighlighted(announcement) && (
                      <Badge variant="outline">Pinned</Badge>
                    )}
                  </div>
                  <h4 className="mt-2 font-medium">{announcement.title}</h4>
                  <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                    {announcement.content}
                  </p>
                </Link>
              ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Forum Discussions</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/member/forums">
                View All
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentForumThreads.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <MessageSquare className="h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 text-sm text-muted-foreground">No discussions yet</p>
                <Button className="mt-4" size="sm" asChild>
                  <Link href="/member/forums">Start a Discussion</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {recentForumThreads.map((thread) => (
                  <Link
                    key={thread.id}
                    href="/member/forums"
                    className="block rounded-lg border border-border p-4 transition-colors hover:bg-muted/50"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      {thread.isPinned && <Badge variant="outline">Pinned</Badge>}
                      <Badge variant="secondary" className="text-xs">
                        {thread.categoryName}
                      </Badge>
                    </div>
                    <h4 className="mt-2 font-medium line-clamp-1">{thread.title}</h4>
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                      {thread.content}
                    </p>
                    <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">{thread.authorName}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatForumDate(thread.date)}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="h-3 w-3" />
                        {thread.replies.length}
                      </span>
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="h-3 w-3" />
                        {thread.likes}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
