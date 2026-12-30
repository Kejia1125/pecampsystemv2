export type ReportType = "membership" | "events" | "engagement" | "financial"

export type ReportVariable = {
  key: string
  label: string
}

export const REPORT_TYPES: { value: ReportType; label: string }[] = [
  { value: "membership", label: "Membership Report" },
  { value: "events", label: "Event Participation" },
  { value: "engagement", label: "Engagement Analysis" },
  { value: "financial", label: "Financial Summary" },
]

export const REPORT_VARIABLES: Record<ReportType, ReportVariable[]> = {
  membership: [
    { key: "memberId", label: "Member ID" },
    { key: "fullName", label: "Full Name" },
    { key: "icPassport", label: "IC / Passport" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "organisation", label: "Organisation" },
    { key: "occupation", label: "Occupation" },
    { key: "membershipType", label: "Membership Type" },
    { key: "membershipStatus", label: "Membership Status" },
    { key: "approvalStatus", label: "Approval Status" },
    { key: "paymentStatus", label: "Payment Status" },
    { key: "applicationDate", label: "Application Date" },
    { key: "approvalDate", label: "Approval Date" },
    { key: "certificateNumber", label: "Certificate Number" },
  ],
  events: [
    { key: "eventTitle", label: "Event Title" },
    { key: "eventDate", label: "Event Date" },
    { key: "location", label: "Location" },
    { key: "eventType", label: "Event Type" },
    { key: "eventStatus", label: "Event Status" },
    { key: "capacity", label: "Capacity" },
    { key: "registered", label: "Registered" },
    { key: "attendeeName", label: "Attendee Name" },
    { key: "attendeeEmail", label: "Attendee Email" },
    { key: "registrationStatus", label: "Registration Status" },
    { key: "registeredAt", label: "Registered At" },
  ],
  engagement: [
    { key: "memberId", label: "Member ID" },
    { key: "fullName", label: "Full Name" },
    { key: "organisation", label: "Organisation" },
    { key: "eventsOrganised", label: "Events Organised" },
    { key: "eventsAttended", label: "Events Attended" },
    { key: "volunteerCount", label: "Volunteer" },
    { key: "speakerCount", label: "Speaker" },
    { key: "forumPosts", label: "Forum Posts" },
    { key: "messagesSent", label: "Messages Sent" },
    { key: "totalActivities", label: "Total Activities" },
  ],
  financial: [
    { key: "referenceId", label: "Reference ID" },
    { key: "memberName", label: "Member Name" },
    { key: "memberId", label: "Member ID" },
    { key: "paymentType", label: "Payment Type" },
    { key: "membershipType", label: "Membership Type" },
    { key: "amount", label: "Amount (RM)" },
    { key: "paymentMethod", label: "Payment Method" },
    { key: "paymentStatus", label: "Payment Status" },
    { key: "paymentDate", label: "Payment Date" },
  ],
}

export const DEFAULT_REPORT_VARIABLES: Record<ReportType, string[]> = {
  membership: [
    "memberId",
    "fullName",
    "organisation",
    "membershipType",
    "membershipStatus",
    "approvalStatus",
    "paymentStatus",
    "applicationDate",
  ],
  events: [
    "eventTitle",
    "eventDate",
    "location",
    "registered",
    "attendeeName",
    "registrationStatus",
  ],
  engagement: [
    "memberId",
    "fullName",
    "organisation",
    "eventsOrganised",
    "eventsAttended",
    "volunteerCount",
    "speakerCount",
    "forumPosts",
    "totalActivities",
  ],
  financial: [
    "referenceId",
    "memberName",
    "paymentType",
    "amount",
    "paymentMethod",
    "paymentStatus",
    "paymentDate",
  ],
}

export function isReportType(value: string): value is ReportType {
  return REPORT_TYPES.some((type) => type.value === value)
}
