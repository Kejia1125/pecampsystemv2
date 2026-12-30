"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn } from "@/lib/utils"
import { formatIsoDate } from "@/lib/date-format"
import {
  Users,
  UserCheck,
  UserX,
  UserPlus,
  TrendingUp,
  Activity,
  ArrowRight,
  CreditCard,
  Wallet,
  Mic,
  HandHeart,
  FileText,
  Building2,
  Award,
  Calendar,
  Megaphone,
  BarChart3,
  type LucideIcon,
} from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Switch } from "@/components/ui/switch"
import { toast } from "sonner"
import {
  DistributionPieChart,
  EngagementBarChart,
  EventParticipationChart,
  MembershipGrowthChart,
  OrganisationBarChart,
} from "@/components/analysis-charts"
import type { Event } from "@/lib/types"
import { isEventHistory } from "@/lib/event-history"
import {
  compareEventsByDate,
  formatEventTimeRange,
  getEventApplicationTypeBadgeClass,
  getEventApplicationTypeLabel,
} from "@/lib/event-utils"

type EventApplication = {
  id: string
  eventId: string
  eventTitle: string
  applicantName: string
  applicantEmail: string
  applicantPhone?: string
  type: "new_event" | "speaker" | "volunteer"
  status: string
  submittedAt: string
  details?: string
  eventDate?: string
  eventTime?: string
  eventLocation?: string
}

type DashboardStats = {
  totalMembers: number
  activeMembers: number
  inactiveMembers: number
  pendingApplications: number
  pendingNewRegistrations: number
  pendingRenewalRequests: number
  pendingPayments: number
  pendingEventApplications: number
  pendingOrganisations: number
  verifiedRevenue: number
  recentApplications: {
    id: string
    name: string
    email: string
    memberId: string | null
    membershipType: string
    membershipLabel: string
    approvalStatus: string
    approvalStatusLabel: string
    paymentStatus: string
    paymentStatusLabel: string
    applicationDate: string
  }[]
  recentEventApplications: EventApplication[]
  membershipGrowth: { month: string; members: number; newMembers: number }[]
  memberDistribution: { type: string; value: number; fill: string }[]
  organisationAnalysis: {
    organisation: string
    fullOrganisation?: string
    members: number
    fill: string
  }[]
  eventAnalysis: {
    title: string
    fullTitle?: string
    registered: number
    capacity: number
  }[]
  eventTypes: { type: string; value: number; fill: string }[]
  engagementAnalysis: { category: string; threads: number; replies: number; likes: number }[]
  paymentAnalysis: { status: string; value: number; fill: string }[]
}

function DashboardStatCard({
  title,
  value,
  icon: Icon,
  iconClassName,
  href,
  detail,
}: {
  title: string
  value: string | number
  icon: LucideIcon
  iconClassName: string
  href?: string
  detail?: string
}) {
  const card = (
    <Card className={cn("h-full", href && "transition-colors hover:border-primary/30")}>
      <CardContent className="flex h-full min-h-[148px] p-6">
        <div className="flex w-full items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <p className="min-h-10 text-sm font-medium leading-5 text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
            <p className="min-h-8 text-xs leading-4 text-muted-foreground">{detail ?? ""}</p>
          </div>
          <div className={cn("rounded-lg p-3", iconClassName)}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  )

  if (!href) return card

  return (
    <Link href={href} className="block h-full">
      {card}
    </Link>
  )
}

function QuickActionCard({
  href,
  title,
  description,
  icon: Icon,
  iconClassName,
  count,
}: {
  href: string
  title: string
  description: string
  icon: LucideIcon
  iconClassName: string
  count?: number
}) {
  const pending = (count ?? 0) > 0

  return (
    <Link
      href={href}
      className={cn(
        "group flex h-full min-h-[112px] items-start gap-3 rounded-xl border p-4 transition-colors",
        pending
          ? "border-amber-200 bg-amber-50/70 hover:border-amber-300 hover:bg-amber-50 dark:border-amber-900/70 dark:bg-amber-950/25 dark:hover:border-amber-800 dark:hover:bg-amber-950/40"
          : "border-border bg-card hover:border-primary/30 hover:bg-muted/40"
      )}
    >
      <div className={cn("rounded-lg p-2.5", iconClassName)}>
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="font-medium leading-snug">{title}</p>
          {pending ? (
            <Badge className="shrink-0 bg-amber-500 text-white hover:bg-amber-500">
              {count}
            </Badge>
          ) : null}
        </div>
        <p className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = React.useState<DashboardStats | null>(null)
  const [upcomingEvents, setUpcomingEvents] = React.useState<Event[]>([])
  const [isLoading, setIsLoading] = React.useState(true)

  const loadDashboard = React.useCallback(async () => {
    try {
      const [statsRes, eventsRes] = await Promise.all([
        fetch("/api/admin/stats"),
        fetch("/api/admin/events"),
      ])
      const statsData = await statsRes.json()
      const eventsData = await eventsRes.json()
      if (statsRes.ok) setStats(statsData)
      if (eventsRes.ok) {
        setUpcomingEvents(
          eventsData
            .filter(
              (e: Event) =>
                (e.status === "upcoming" || e.status === "ongoing") &&
                !isEventHistory(e)
            )
            .sort((a: Event, b: Event) => compareEventsByDate(a, b, "asc"))
        )
      }
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadDashboard()
  }, [loadDashboard])

  const toggleRecruitment = async (
    eventId: string,
    field: "recruitSpeakers" | "recruitVolunteers",
    value: boolean
  ) => {
    try {
      const res = await fetch(`/api/admin/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update event")
      setUpcomingEvents((prev) =>
        prev.map((event) => (event.id === eventId ? data : event))
      )
      toast.success(value ? "Recruitment opened" : "Recruitment closed")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update event")
    }
  }

  const formatDate = (dateString: string) => formatIsoDate(dateString)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/admin/reports">View Reports</Link>
          </Button>
          <Button asChild>
            <Link href="/admin/members">
              <UserPlus className="mr-2 h-4 w-4" />
              Manage Members
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardStatCard
          title="Total Members"
          value={isLoading ? "..." : stats?.totalMembers ?? 0}
          icon={Users}
          iconClassName="bg-emerald-500/10 text-emerald-600"
        />
        <DashboardStatCard
          title="Active Members"
          value={isLoading ? "..." : stats?.activeMembers ?? 0}
          icon={UserCheck}
          iconClassName="bg-emerald-500/10 text-emerald-600"
          href="/admin/members"
        />
        <DashboardStatCard
          title="Inactive Members"
          value={isLoading ? "..." : stats?.inactiveMembers ?? 0}
          icon={UserX}
          iconClassName="bg-slate-500/10 text-slate-600"
          href="/admin/members"
        />
        <DashboardStatCard
          title="Pending Member Approvals"
          value={isLoading ? "..." : stats?.pendingApplications ?? 0}
          icon={UserPlus}
          iconClassName="bg-orange-500/10 text-orange-600"
          href="/admin/members?tab=pending"
          detail={
            isLoading
              ? undefined
              : `${stats?.pendingNewRegistrations ?? 0} new registrations · ${stats?.pendingRenewalRequests ?? 0} renewal requests`
          }
        />
        <DashboardStatCard
          title="Pending Payment Verification"
          value={isLoading ? "..." : stats?.pendingPayments ?? 0}
          icon={CreditCard}
          iconClassName="bg-amber-500/10 text-amber-600"
          href="/admin/payments"
        />
        <DashboardStatCard
          title="Contribution Applications"
          value={isLoading ? "..." : stats?.pendingEventApplications ?? 0}
          icon={FileText}
          iconClassName="bg-blue-500/10 text-blue-600"
        />
        <DashboardStatCard
          title="Organisation Reviews"
          value={isLoading ? "..." : stats?.pendingOrganisations ?? 0}
          icon={Building2}
          iconClassName="bg-violet-500/10 text-violet-600"
          href="/admin/members?tab=organisations"
        />
        <DashboardStatCard
          title="Verified Revenue"
          value={
            isLoading
              ? "..."
              : `RM ${(stats?.verifiedRevenue ?? 0).toLocaleString("en-MY", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`
          }
          icon={Wallet}
          iconClassName="bg-teal-500/10 text-teal-600"
          href="/admin/payments"
        />
      </div>

      <Card className="overflow-hidden border-sky-100 dark:border-sky-900/60">
        <CardHeader className="space-y-1 bg-gradient-to-r from-sky-50 via-emerald-50 to-amber-50 dark:from-sky-950/50 dark:via-emerald-950/40 dark:to-amber-950/30">
          <CardTitle>Quick Actions</CardTitle>
          <p className="text-sm text-muted-foreground">
            Jump to pending reviews and the main admin modules.
          </p>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid items-stretch gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <QuickActionCard
              href="/admin/payments"
              title="Review payments"
              description="Verify membership fees and renewal payments."
              icon={CreditCard}
              iconClassName="bg-amber-500/10 text-amber-600"
              count={stats?.pendingPayments}
            />
            <QuickActionCard
              href="/admin/members?tab=pending"
              title="Approve applications"
              description="Review new registrations and renewal requests."
              icon={UserPlus}
              iconClassName="bg-orange-500/10 text-orange-600"
              count={stats?.pendingApplications}
            />
            <QuickActionCard
              href="/admin/events"
              title="Contribution applications"
              description="Review hosting, speaker, and volunteer requests."
              icon={FileText}
              iconClassName="bg-blue-500/10 text-blue-600"
              count={stats?.pendingEventApplications}
            />
            <QuickActionCard
              href="/admin/members?tab=organisations"
              title="Organisation reviews"
              description="Approve newly submitted institutions."
              icon={Building2}
              iconClassName="bg-violet-500/10 text-violet-600"
              count={stats?.pendingOrganisations}
            />
            <QuickActionCard
              href="/admin/members?tab=certificates"
              title="Certificates"
              description="Issue certificates and update the master template."
              icon={Award}
              iconClassName="bg-emerald-500/10 text-emerald-600"
            />
            <QuickActionCard
              href="/admin/events"
              title="Manage events"
              description="Create events and open speaker or volunteer recruitment."
              icon={Calendar}
              iconClassName="bg-sky-500/10 text-sky-600"
            />
            <QuickActionCard
              href="/admin/communication"
              title="Communication"
              description="Send announcements and reply to member messages."
              icon={Megaphone}
              iconClassName="bg-rose-500/10 text-rose-600"
            />
            <QuickActionCard
              href="/admin/reports"
              title="Reports"
              description="Export membership reports by date, type, or institute."
              icon={BarChart3}
              iconClassName="bg-teal-500/10 text-teal-600"
            />
          </div>
        </CardContent>
      </Card>

      <div className="grid items-stretch gap-6 lg:grid-cols-7">
        <Card className="h-full overflow-hidden border-emerald-100 dark:border-emerald-900/60 lg:col-span-4">
          <CardHeader className="space-y-0 bg-gradient-to-r from-emerald-50 via-sky-50 to-amber-50 dark:from-emerald-950/50 dark:via-sky-950/40 dark:to-amber-950/30">
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              Membership Growth
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <MembershipGrowthChart data={stats?.membershipGrowth ?? []} />
          </CardContent>
        </Card>

        <Card className="h-full overflow-hidden border-sky-100 dark:border-sky-900/60 lg:col-span-3">
          <CardHeader className="space-y-0 bg-gradient-to-r from-sky-50 via-violet-50 to-rose-50 dark:from-sky-950/50 dark:via-violet-950/40 dark:to-rose-950/30">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-sky-600" />
              Member Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <DistributionPieChart
              data={stats?.memberDistribution ?? []}
              nameKey="type"
              emptyMessage="No member data yet"
            />
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden border-violet-100 dark:border-violet-900/60">
        <CardHeader className="space-y-0 bg-gradient-to-r from-violet-50 via-sky-50 to-emerald-50 dark:from-violet-950/50 dark:via-sky-950/40 dark:to-emerald-950/30">
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-violet-600" />
            Organisation Analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <OrganisationBarChart data={stats?.organisationAnalysis ?? []} />
        </CardContent>
      </Card>

      <div className="grid items-stretch gap-6 lg:grid-cols-7">
        <Card className="h-full overflow-hidden border-sky-100 dark:border-sky-900/60 lg:col-span-4">
          <CardHeader className="space-y-0 bg-gradient-to-r from-sky-50 via-emerald-50 to-amber-50 dark:from-sky-950/50 dark:via-emerald-950/40 dark:to-amber-950/30">
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-sky-600" />
              Event Participation
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <EventParticipationChart data={stats?.eventAnalysis ?? []} />
          </CardContent>
        </Card>

        <Card className="h-full overflow-hidden border-amber-100 dark:border-amber-900/60 lg:col-span-3">
          <CardHeader className="space-y-0 bg-gradient-to-r from-amber-50 via-orange-50 to-rose-50 dark:from-amber-950/50 dark:via-orange-950/40 dark:to-rose-950/30">
            <CardTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-amber-600" />
              Event Types
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <DistributionPieChart
              data={stats?.eventTypes ?? []}
              nameKey="type"
              emptyMessage="No event type data yet"
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <Card className="h-full overflow-hidden border-rose-100 dark:border-rose-900/60">
          <CardHeader className="space-y-0 bg-gradient-to-r from-rose-50 via-violet-50 to-sky-50 dark:from-rose-950/50 dark:via-violet-950/40 dark:to-sky-950/30">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-rose-600" />
              Engagement Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <EngagementBarChart data={stats?.engagementAnalysis ?? []} />
          </CardContent>
        </Card>

        <Card className="h-full overflow-hidden border-emerald-100 dark:border-emerald-900/60">
          <CardHeader className="space-y-0 bg-gradient-to-r from-emerald-50 via-teal-50 to-sky-50 dark:from-emerald-950/50 dark:via-teal-950/40 dark:to-sky-950/30">
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-emerald-600" />
              Payment Status
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <DistributionPieChart
              data={stats?.paymentAnalysis ?? []}
              nameKey="status"
              emptyMessage="No payment data yet"
            />
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Events & Recruitment */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Upcoming Events & Recruitment</CardTitle>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/admin/events">
              Manage Events
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-center text-muted-foreground py-8">Loading events...</p>
          ) : upcomingEvents.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No upcoming events</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Event</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead className="text-center">Recruit Speakers</TableHead>
                    <TableHead className="text-center">Recruit Volunteers</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {upcomingEvents.map((event) => (
                    <TableRow key={event.id}>
                      <TableCell className="font-medium">{event.title}</TableCell>
                      <TableCell>{formatDate(event.date)}</TableCell>
                      <TableCell>{formatEventTimeRange(event.time, event.endTime)}</TableCell>
                      <TableCell className="max-w-[180px] truncate">{event.location}</TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Mic className="h-4 w-4 text-muted-foreground" />
                          <Switch
                            checked={event.recruitSpeakers}
                            onCheckedChange={(checked) =>
                              toggleRecruitment(event.id, "recruitSpeakers", checked)
                            }
                          />
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-2">
                          <HandHeart className="h-4 w-4 text-muted-foreground" />
                          <Switch
                            checked={event.recruitVolunteers}
                            onCheckedChange={(checked) =>
                              toggleRecruitment(event.id, "recruitVolunteers", checked)
                            }
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bottom Row — two equal columns */}
      <div className="grid gap-6 lg:grid-cols-2 items-stretch">
        {/* Recent Event Applications */}
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Hosting, Speaker & Volunteer Applications</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/events">
                Review All
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center text-muted-foreground py-8">Loading...</p>
            ) : !stats?.recentEventApplications.length ? (
              <p className="text-center text-muted-foreground py-8">
                No pending contribution applications
              </p>
            ) : (
              <div className="space-y-4">
                {stats.recentEventApplications.map((application) => (
                  <div
                    key={application.id}
                    className="flex items-start justify-between gap-4 rounded-lg border border-border p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{application.applicantName}</p>
                      <p className="text-sm text-muted-foreground truncate">
                        {application.applicantEmail}
                        {application.applicantPhone
                          ? ` · ${application.applicantPhone}`
                          : ""}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <Badge
                          className={getEventApplicationTypeBadgeClass(application.type)}
                          variant="outline"
                        >
                          {getEventApplicationTypeLabel(application.type)}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {application.eventTitle}
                        </span>
                      </div>
                      {(application.eventDate || application.eventLocation) && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {[application.eventDate, application.eventTime, application.eventLocation]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                      {application.details && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {application.details}
                        </p>
                      )}
                    </div>
                    <Badge variant="outline" className="capitalize shrink-0">
                      {application.status}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Registrations */}
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle>Recent Registrations</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/admin/members">
                View All
                <ArrowRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-center text-muted-foreground py-8">Loading...</p>
            ) : !stats?.recentApplications.length ? (
              <p className="text-center text-muted-foreground py-8">
                No registrations yet
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Member</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Registered</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {stats.recentApplications.map((application) => (
                      <TableRow key={application.id}>
                        <TableCell>
                          <Link
                            href="/admin/members"
                            className="flex items-center gap-3 min-w-0"
                          >
                            <Avatar className="h-9 w-9 shrink-0">
                              <AvatarFallback className="text-xs">
                                {application.name
                                  .split(" ")
                                  .map((n) => n[0])
                                  .join("")}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="font-medium truncate">{application.name}</p>
                              <p className="text-xs text-muted-foreground truncate">
                                {application.memberId || application.email}
                              </p>
                            </div>
                          </Link>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{application.membershipLabel}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="text-sm font-medium">
                              {application.approvalStatusLabel}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {application.paymentStatusLabel}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm">
                          {formatDate(application.applicationDate)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
