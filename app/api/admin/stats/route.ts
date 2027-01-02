import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { EventApplicationModel } from "@/lib/models/event-application"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { serializeEventApplication, withApplicantContact } from "@/lib/event-utils"
import {
  getMemberSearchIndex,
  lookupMemberSearchProfile,
} from "@/lib/member-search-index"
import {
  ALL_MEMBERSHIP_OPTIONS,
  getMembershipShortLabel,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { formatApprovalStatus, formatPaymentStatus } from "@/lib/payment-config"
import { hasFullMemberAccess } from "@/lib/member-access"
import { formatIsoDate } from "@/lib/date-format"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { OrganisationReviewModel } from "@/lib/models/organisation-review"
import { sendMembershipRenewalReminders } from "@/lib/membership-reminders"
import { logger } from "@/lib/logger"
import { isEventHistory } from "@/lib/event-history"

const CHART_COLORS = [
  "#76C046",
  "#26AAE1",
  "#F59E0B",
  "#8B5CF6",
  "#EF4444",
  "#14B8A6",
]

function buildMembershipGrowth(
  applications: { approvalStatus: string; applicationDate: Date }[]
) {
  const approved = applications.filter((a) => a.approvalStatus === "approved")
  const monthLabels = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ]
  const now = new Date()
  const points = []

  for (let i = 5; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i + 1, 0)
    const monthStart = new Date(date.getFullYear(), date.getMonth(), 1)
    const members = approved.filter(
      (app) => new Date(app.applicationDate) <= date
    ).length
    const newMembers = approved.filter((app) => {
      const applied = new Date(app.applicationDate)
      return applied >= monthStart && applied <= date
    }).length
    points.push({
      month: monthLabels[date.getMonth()],
      members,
      newMembers,
    })
  }

  return points
}

function shortenLabel(value: string, max = 24) {
  const trimmed = value.trim() || "Not specified"
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed
}

function buildOrganisationAnalysis(
  applications: { approvalStatus: string; company?: string }[]
) {
  const counts = new Map<string, number>()
  for (const application of applications) {
    if (application.approvalStatus !== "approved") continue
    const organisation = application.company?.trim() || "Not specified"
    counts.set(organisation, (counts.get(organisation) ?? 0) + 1)
  }

  const sorted = [...counts.entries()].sort((left, right) => right[1] - left[1])
  const top = sorted.slice(0, 6)
  const others = sorted.slice(6).reduce((sum, [, value]) => sum + value, 0)
  const rows = top.map(([organisation, members], index) => ({
    organisation: shortenLabel(organisation, 28),
    fullOrganisation: organisation,
    members,
    fill: CHART_COLORS[index % CHART_COLORS.length],
  }))
  if (others > 0) {
    rows.push({
      organisation: "Others",
      fullOrganisation: "Others",
      members: others,
      fill: "#94A3B8",
    })
  }
  return rows
}

function formatEventChartLabel(title: string, date: string) {
  const parsed = new Date(date)
  const stamp = Number.isNaN(parsed.getTime())
    ? ""
    : formatIsoDate(parsed)
  return shortenLabel(stamp ? `${title} (${stamp})` : title, 28)
}

function buildEventAnalysis(
  events: { eventId: string; title: string; date: string; capacity: number; registered: number }[],
  registrations: { eventId: string; status: string }[]
) {
  return [...events]
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())
    .slice(0, 6)
    .map((event, index) => {
      const registered = registrations.filter(
        (registration) =>
          registration.eventId === event.eventId && registration.status === "registered"
      ).length
      return {
        title: formatEventChartLabel(event.title, event.date),
        fullTitle: event.title,
        registered: registered || event.registered || 0,
        capacity: event.capacity,
      }
    })
}

function buildEventTypes(events: { type: string }[]) {
  const labels = ["workshop", "seminar", "conference", "webinar", "social"]
  return labels
    .map((type, index) => ({
      type: type.charAt(0).toUpperCase() + type.slice(1),
      value: events.filter((event) => event.type === type).length,
      fill: CHART_COLORS[index % CHART_COLORS.length],
    }))
    .filter((entry) => entry.value > 0)
}

function buildEngagementAnalysis(
  threads: { categoryName: string; replyCount: number; likes: number }[]
) {
  const groups = new Map<string, { threads: number; replies: number; likes: number }>()
  for (const thread of threads) {
    const category = thread.categoryName?.trim() || "General"
    const current = groups.get(category) ?? { threads: 0, replies: 0, likes: 0 }
    current.threads += 1
    current.replies += thread.replyCount
    current.likes += thread.likes
    groups.set(category, current)
  }
  return [...groups.entries()].map(([category, value]) => ({
    category: shortenLabel(category, 18),
    ...value,
  }))
}

function buildPaymentAnalysis(applications: { paymentStatus: string }[]) {
  const labels: Record<string, string> = {
    pending: "Pending",
    pending_verification: "Pending Payment Verification",
    verified: "Verified",
    rejected: "Rejected",
    failed: "Failed",
    paid: "Paid",
  }
  const counts = new Map<string, number>()
  for (const application of applications) {
    const label = labels[application.paymentStatus] ?? application.paymentStatus
    counts.set(label, (counts.get(label) ?? 0) + 1)
  }
  return [...counts.entries()].map(([status, value], index) => ({
    status,
    value,
    fill: CHART_COLORS[index % CHART_COLORS.length],
  }))
}

function buildMemberDistribution(
  applications: {
    approvalStatus: string
    membershipType: RegistrationMembershipType
  }[]
) {
  const approved = applications.filter((a) => a.approvalStatus === "approved")

  return ALL_MEMBERSHIP_OPTIONS.map((option, index) => ({
    type: option.label.replace(" (Annual)", "").replace(" Membership", ""),
    value: approved.filter((a) => a.membershipType === option.value).length,
    fill: CHART_COLORS[index % CHART_COLORS.length],
  })).filter((entry) => entry.value > 0)
}

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    void sendMembershipRenewalReminders().catch((error) => {
      logger.error(
        {
          err: error,
          stack: error instanceof Error ? error.stack : undefined,
          path: "/api/admin/stats",
        },
        "Failed to run membership reminder check"
      )
    })

    const [
      applications,
      renewals,
      eventApplications,
      events,
      registrations,
      threads,
    ] = await Promise.all([
      MembershipApplicationModel.find().lean(),
      MembershipRenewalModel.find().lean(),
      EventApplicationModel.find().sort({ submittedAt: -1 }).lean(),
      EventModel.find().lean(),
      EventRegistrationModel.find().lean(),
      ForumThreadModel.find().lean(),
    ])

    const approvedMembers = applications.filter((a) => a.approvalStatus === "approved")
    const activeMembers = approvedMembers.filter((a) => hasFullMemberAccess(a))
    const inactiveMembers = approvedMembers.filter((a) => !hasFullMemberAccess(a))
    const pendingApproval = applications.filter(
      (a) => a.approvalStatus === "pending" && a.paymentStatus === "verified"
    )
    const pendingPayments = applications.filter(
      (a) => a.paymentStatus === "pending_verification"
    )
    const pendingRenewals = renewals.filter(
      (r) => r.paymentStatus === "pending_verification"
    )
    const pendingNewRegistrations = pendingApproval.length
    const pendingRenewalRequests = pendingRenewals.length
    const pendingEventApplications = eventApplications.filter(
      (a) => a.status === "pending"
    )
    const pendingOrganisations = await OrganisationReviewModel.countDocuments({
      status: "pending",
    })
    const verifiedRevenue =
      applications
        .filter((a) => a.paymentStatus === "verified")
        .reduce((sum, a) => sum + a.paymentAmount, 0) +
      renewals
        .filter((r) => r.paymentStatus === "verified")
        .reduce((sum, r) => sum + r.amount, 0)

    const recentApplications = [...applications]
      .sort((a, b) => {
        const aPending = a.approvalStatus === "pending" ? 0 : 1
        const bPending = b.approvalStatus === "pending" ? 0 : 1
        if (aPending !== bPending) return aPending - bPending
        return (
          new Date(b.applicationDate).getTime() - new Date(a.applicationDate).getTime()
        )
      })
      .slice(0, 5)
      .map((app) => ({
        id: app._id.toString(),
        name: app.fullName,
        email: app.email,
        memberId: app.memberId ?? null,
        membershipType: app.membershipType,
        membershipLabel: getMembershipShortLabel(app.membershipType),
        approvalStatus: app.approvalStatus,
        approvalStatusLabel: formatApprovalStatus(app.approvalStatus),
        paymentStatus: app.paymentStatus,
        paymentStatusLabel: formatPaymentStatus(app.paymentStatus),
        applicationDate: app.applicationDate,
      }))

    const eventById = new Map(events.map((event) => [event.eventId, event]))
    const memberIndex = await getMemberSearchIndex()
    const recentEventApplications = eventApplications
      .filter((a) => a.status === "pending")
      .map((app) =>
        withApplicantContact(
          serializeEventApplication(app, eventById.get(app.eventId ?? "")),
          lookupMemberSearchProfile(memberIndex, app.applicantIcPassport)
        )
      )
      .filter((application) => {
        if (!application.eventDate) return true
        return !isEventHistory({ status: "upcoming", date: application.eventDate })
      })
      .slice(0, 5)

    return NextResponse.json({
      totalMembers: approvedMembers.length,
      activeMembers: activeMembers.length,
      inactiveMembers: inactiveMembers.length,
      pendingApplications: pendingNewRegistrations + pendingRenewalRequests,
      pendingNewRegistrations,
      pendingRenewalRequests,
      pendingPayments: pendingPayments.length + pendingRenewals.length,
      pendingEventApplications: pendingEventApplications.length,
      pendingOrganisations,
      verifiedRevenue,
      recentApplications,
      recentEventApplications,
      membershipGrowth: buildMembershipGrowth(applications),
      memberDistribution: buildMemberDistribution(applications),
      organisationAnalysis: buildOrganisationAnalysis(applications),
      eventAnalysis: buildEventAnalysis(events, registrations),
      eventTypes: buildEventTypes(events),
      engagementAnalysis: buildEngagementAnalysis(threads),
      paymentAnalysis: buildPaymentAnalysis(applications),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load stats"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
