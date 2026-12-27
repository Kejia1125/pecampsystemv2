import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import { PaymentTransactionModel } from "@/lib/models/payment-transaction"
import { EventModel } from "@/lib/models/event"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { buildMemberEngagementRecords } from "@/lib/member-engagement"
import { getMembershipLabel } from "@/lib/membership-config"
import { hasFullMemberAccess } from "@/lib/member-access"
import { formatPaymentStatus, formatApprovalStatus } from "@/lib/payment-config"
import {
  DEFAULT_REPORT_VARIABLES,
  REPORT_TYPES,
  REPORT_VARIABLES,
  isReportType,
  type ReportType,
} from "@/lib/report-config"
import {
  isReportSortDirection,
  sortReportRows,
} from "@/lib/report-sort"

type ReportFilters = {
  membershipType: string
  institute: string
}

function matchesFilters(
  membershipType: string | undefined,
  institute: string | undefined,
  filters: ReportFilters
) {
  if (filters.membershipType && membershipType !== filters.membershipType) {
    return false
  }
  if (
    filters.institute &&
    (institute ?? "").trim().toLowerCase() !== filters.institute.trim().toLowerCase()
  ) {
    return false
  }
  return true
}

function parseDate(value: string | null, endOfDay = false) {
  if (!value) return null
  const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}`)
  return Number.isNaN(date.getTime()) ? null : date
}

function inRange(value: Date | string | undefined, from: Date | null, to: Date | null) {
  if (!value) return !from && !to
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return false
  if (from && date < from) return false
  if (to && date > to) return false
  return true
}

function formatDate(value: Date | string | undefined) {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function pickColumns(reportType: ReportType, variables: string[]) {
  const allowed = REPORT_VARIABLES[reportType]
  const selected = variables.filter((key) => allowed.some((item) => item.key === key))
  const keys = selected.length > 0 ? selected : DEFAULT_REPORT_VARIABLES[reportType]
  return allowed.filter((item) => keys.includes(item.key))
}

function projectRow(
  row: Record<string, string | number>,
  columns: { key: string; label: string }[]
) {
  const projected: Record<string, string | number> = {}
  for (const column of columns) {
    projected[column.key] = row[column.key] ?? ""
  }
  return projected
}

async function buildMembershipReport(
  from: Date | null,
  to: Date | null,
  filters: ReportFilters
) {
  const applications = await MembershipApplicationModel.find().lean()
  const filtered = applications.filter(
    (app) =>
      inRange(app.applicationDate, from, to) &&
      matchesFilters(app.membershipType, app.company, filters)
  )

  const rows = filtered.map((app) => ({
    memberId: app.memberId ?? "",
    fullName: app.fullName,
    icPassport: app.icPassport,
    email: app.email,
    phone: app.phone,
    organisation: app.company,
    occupation: app.occupation,
    membershipType: getMembershipLabel(app.membershipType),
    approvalStatus: formatApprovalStatus(app.approvalStatus),
    paymentStatus: formatPaymentStatus(app.paymentStatus),
    applicationDate: formatDate(app.applicationDate),
    approvalDate: formatDate(app.approvalDate),
    certificateNumber: app.certificateNumber ?? "",
  }))

  return {
    rows,
    summary: [
      { label: "Total records", value: rows.length },
      {
        label: "Approved members",
        value: filtered.filter((app) => app.approvalStatus === "approved").length,
      },
      {
        label: "Active members",
        value: filtered.filter(
          (app) => app.approvalStatus === "approved" && hasFullMemberAccess(app)
        ).length,
      },
      {
        label: "Inactive members",
        value: filtered.filter(
          (app) => app.approvalStatus === "approved" && !hasFullMemberAccess(app)
        ).length,
      },
      {
        label: "Pending applications",
        value: filtered.filter((app) => app.approvalStatus === "pending").length,
      },
    ],
  }
}

async function buildEventsReport(
  from: Date | null,
  to: Date | null,
  filters: ReportFilters
) {
  const [events, registrations, applications] = await Promise.all([
    EventModel.find().lean(),
    EventRegistrationModel.find().lean(),
    MembershipApplicationModel.find().lean(),
  ])

  const memberByIc = new Map(applications.map((app) => [app.icPassport, app]))
  const memberByEmail = new Map(
    applications.map((app) => [app.email.toLowerCase(), app])
  )
  const eventMap = new Map(events.map((event) => [event.eventId, event]))
  const rows: Record<string, string | number>[] = []
  const filtersActive = Boolean(filters.membershipType || filters.institute)

  for (const registration of registrations) {
    const event = eventMap.get(registration.eventId)
    if (!event) continue
    if (!inRange(event.date, from, to) && !inRange(registration.registeredAt, from, to)) {
      continue
    }
    const member =
      memberByIc.get(registration.icPassport) ??
      memberByEmail.get(registration.memberEmail.toLowerCase())
    if (
      filtersActive &&
      !matchesFilters(member?.membershipType, member?.company, filters)
    ) {
      continue
    }
    rows.push({
      eventTitle: event.title,
      eventDate: formatDate(event.date),
      location: event.location,
      eventType: event.type,
      eventStatus: event.status,
      capacity: event.capacity,
      registered: event.registered,
      attendeeName: registration.memberName,
      attendeeEmail: registration.memberEmail,
      registrationStatus: registration.status,
      registeredAt: formatDate(registration.registeredAt),
    })
  }

  if (rows.length === 0 && !filtersActive) {
    for (const event of events) {
      if (!inRange(event.date, from, to)) continue
      rows.push({
        eventTitle: event.title,
        eventDate: formatDate(event.date),
        location: event.location,
        eventType: event.type,
        eventStatus: event.status,
        capacity: event.capacity,
        registered: event.registered,
        attendeeName: "",
        attendeeEmail: "",
        registrationStatus: "",
        registeredAt: "",
      })
    }
  }

  return {
    rows,
    summary: [
      { label: "Events in range", value: events.filter((event) => inRange(event.date, from, to)).length },
      { label: "Registrations", value: rows.filter((row) => row.attendeeName).length },
    ],
  }
}

async function buildEngagementReport(
  from: Date | null,
  to: Date | null,
  filters: ReportFilters
) {
  const records = await buildMemberEngagementRecords()
  const filtered = records.filter((record) => {
    if (!matchesFilters(record.membershipType, record.institution, filters)) {
      return false
    }
    if (!from && !to) return true
    return record.activities.some((activity) => inRange(activity.date, from, to))
  })

  const rows = filtered.map((record) => {
    const activities =
      from || to
        ? record.activities.filter((activity) => inRange(activity.date, from, to))
        : record.activities
    const eventsOrganised = activities.filter(
      (activity) => activity.type === "organised" && activity.status === "approved"
    ).length
    const eventsAttended = activities.filter(
      (activity) => activity.type === "attended" && activity.status === "registered"
    ).length
    const volunteerCount = activities.filter(
      (activity) => activity.type === "volunteer" && activity.status === "approved"
    ).length
    const speakerCount = activities.filter(
      (activity) => activity.type === "speaker" && activity.status === "approved"
    ).length
    const forumPosts = activities.filter(
      (activity) =>
        activity.type === "forum_thread" || activity.type === "forum_reply"
    ).length
    const messagesSent = activities.filter(
      (activity) => activity.type === "message"
    ).length

    return {
      memberId: record.memberId ?? "",
      fullName: record.name,
      organisation: record.institution,
      eventsOrganised,
      eventsAttended,
      volunteerCount,
      speakerCount,
      forumPosts,
      messagesSent,
      totalActivities:
        eventsOrganised +
        eventsAttended +
        volunteerCount +
        speakerCount +
        forumPosts +
        messagesSent,
    }
  })

  return {
    rows,
    summary: [
      { label: "Members", value: rows.length },
      {
        label: "Events organised",
        value: rows.reduce((sum, row) => sum + Number(row.eventsOrganised), 0),
      },
      {
        label: "Event attendances",
        value: rows.reduce((sum, row) => sum + Number(row.eventsAttended), 0),
      },
      {
        label: "Volunteer participations",
        value: rows.reduce((sum, row) => sum + Number(row.volunteerCount), 0),
      },
    ],
  }
}

async function buildFinancialReport(
  from: Date | null,
  to: Date | null,
  filters: ReportFilters
) {
  const [applications, renewals, transactions] = await Promise.all([
    MembershipApplicationModel.find().lean(),
    MembershipRenewalModel.find().lean(),
    PaymentTransactionModel.find().lean(),
  ])

  const memberByApplicationId = new Map(
    applications.map((app) => [app.applicationId, app])
  )
  const memberByIc = new Map(applications.map((app) => [app.icPassport, app]))
  const rows: Record<string, string | number>[] = []

  if (transactions.length > 0) {
    for (const transaction of transactions) {
      const date = transaction.paymentDate ?? (transaction as { createdAt?: Date }).createdAt
      if (!inRange(date, from, to)) continue
      const member = memberByApplicationId.get(transaction.applicationId)
      if (!matchesFilters(member?.membershipType, member?.company, filters)) continue
      rows.push({
        referenceId: transaction.transactionId,
        memberName: member?.fullName ?? "",
        memberId: member?.memberId ?? "",
        paymentType: transaction.paymentType,
        membershipType: member ? getMembershipLabel(member.membershipType) : "",
        amount: transaction.amount,
        paymentMethod: transaction.paymentMethod ?? "",
        paymentStatus: transaction.paymentStatus,
        paymentDate: formatDate(date),
      })
    }
  } else {
    for (const app of applications) {
      if (!inRange(app.paymentVerifiedDate ?? app.applicationDate, from, to)) continue
      if (!matchesFilters(app.membershipType, app.company, filters)) continue
      rows.push({
        referenceId: app.applicationId,
        memberName: app.fullName,
        memberId: app.memberId ?? "",
        paymentType: "registration",
        membershipType: getMembershipLabel(app.membershipType),
        amount: app.paymentAmount,
        paymentMethod: "",
        paymentStatus: formatPaymentStatus(app.paymentStatus),
        paymentDate: formatDate(app.paymentVerifiedDate ?? app.applicationDate),
      })
    }
    for (const renewal of renewals) {
      if (!inRange(renewal.paymentVerifiedDate ?? renewal.submittedDate, from, to)) continue
      const member = memberByIc.get(renewal.icPassport)
      if (!matchesFilters(renewal.membershipType, member?.company, filters)) continue
      rows.push({
        referenceId: renewal.renewalId,
        memberName: renewal.memberName,
        memberId: member?.memberId ?? "",
        paymentType: "renewal",
        membershipType: getMembershipLabel(renewal.membershipType),
        amount: renewal.amount,
        paymentMethod: "",
        paymentStatus: formatPaymentStatus(renewal.paymentStatus),
        paymentDate: formatDate(renewal.paymentVerifiedDate ?? renewal.submittedDate),
      })
    }
  }

  const paidTotal = rows
    .filter((row) => row.paymentStatus === "paid" || row.paymentStatus === "Paid")
    .reduce((sum, row) => sum + Number(row.amount || 0), 0)

  return {
    rows,
    summary: [
      { label: "Payment records", value: rows.length },
      { label: "Verified / paid total (RM)", value: paidTotal.toFixed(2) },
    ],
  }
}

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const applications = await MembershipApplicationModel.find()
      .select("company")
      .lean()
    const institutes = [
      ...new Set(
        applications
          .map((app) => app.company?.trim())
          .filter((value): value is string => Boolean(value))
      ),
    ].sort((left, right) => left.localeCompare(right))

    return NextResponse.json({ institutes })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load report filters"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const reportType = body.reportType?.toString() ?? ""
    if (!isReportType(reportType)) {
      return NextResponse.json({ error: "Invalid report type" }, { status: 400 })
    }

    const variables = Array.isArray(body.variables)
      ? body.variables.map((value: unknown) => String(value))
      : DEFAULT_REPORT_VARIABLES[reportType]
    const from = parseDate(body.dateFrom?.toString() ?? null)
    const to = parseDate(body.dateTo?.toString() ?? null, true)
    const filters: ReportFilters = {
      membershipType: body.membershipType?.toString() ?? "",
      institute: body.institute?.toString() ?? "",
    }
    const sortBy = body.sortBy?.toString() ?? ""
    const sortDirRaw = body.sortDir?.toString() ?? "asc"
    const sortDir = isReportSortDirection(sortDirRaw) ? sortDirRaw : "asc"

    await connectDB()

    const built =
      reportType === "membership"
        ? await buildMembershipReport(from, to, filters)
        : reportType === "events"
          ? await buildEventsReport(from, to, filters)
          : reportType === "engagement"
            ? await buildEngagementReport(from, to, filters)
            : await buildFinancialReport(from, to, filters)

    const columns = pickColumns(reportType, variables)
    const title =
      REPORT_TYPES.find((type) => type.value === reportType)?.label ?? "Report"
    const dateRangeParts = [
      body.dateFrom || body.dateTo
        ? `${body.dateFrom || "Start"} to ${body.dateTo || "Today"}`
        : "All dates",
    ]
    if (filters.membershipType) {
      dateRangeParts.push(getMembershipLabel(filters.membershipType))
    }
    if (filters.institute) {
      dateRangeParts.push(filters.institute)
    }
    const dateRange = dateRangeParts.join(" · ")
    const projected = built.rows.map((row) => projectRow(row, columns))
    const sortable = columns.some((column) => column.key === sortBy)
    const rows = sortable ? sortReportRows(projected, sortBy, sortDir) : projected

    return NextResponse.json({
      title,
      reportType,
      dateRange,
      generatedAt: new Date().toLocaleString("en-MY"),
      columns,
      rows,
      summary: built.summary,
      filters: {
        membershipType: filters.membershipType,
        institute: filters.institute,
      },
      sortBy: sortable ? sortBy : "",
      sortDir,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to generate report"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
