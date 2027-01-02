// Member Types
export type MemberStatus = "active" | "inactive" | "expired" | "pending" | "suspended"
export type MembershipType = "regular" | "premium" | "lifetime" | "student"

export interface Member {
  id: string
  name: string
  email: string
  phone: string
  avatar?: string
  status: MemberStatus
  membershipType: MembershipType
  joinDate: string
  expiryDate: string
  address: string
  occupation: string
  company: string
  icPassport?: string
  dateOfBirth?: string
  gender?: string
  engagementScore: number
  eventsAttended: number
  forumPosts: number
  certificatesEarned: number
  paymentStatus?: PaymentStatus
}

// Payment Types
export type PaymentStatus = "pending" | "approved" | "rejected"
export type PaymentType = "registration" | "renewal"

export interface Payment {
  id: string
  memberId: string
  memberName: string
  icPassport: string
  membershipType: MembershipType
  paymentType: PaymentType
  amount: number
  paymentDate: string
  receiptUrl?: string
  status: PaymentStatus
  approvedBy?: string
  approvedDate?: string
  rejectionReason?: string
  notes?: string
}

// Event Types
export type EventType = "workshop" | "seminar" | "conference" | "webinar" | "social" | "other"
export type EventStatus = "upcoming" | "ongoing" | "completed" | "cancelled"

export interface Event {
  id: string
  title: string
  description: string
  date: string
  endDate: string
  time: string
  endTime?: string
  location: string
  type: EventType
  status: EventStatus
  capacity: number
  registered: number
  speakers: Speaker[]
  volunteers: Volunteer[]
  recruitSpeakers: boolean
  recruitVolunteers: boolean
  image?: string
  hostName?: string
  hostIcPassport?: string
  coHosts?: string[]
}

export interface Speaker {
  id: string
  name: string
  title: string
  bio: string
  avatar?: string
  eventId: string
}

export interface Volunteer {
  id: string
  memberId: string
  memberName: string
  role: string
  eventId: string
  status: "pending" | "approved" | "rejected"
}

// Communication Types
export type AnnouncementPriority = "normal" | "important" | "urgent"
export type AnnouncementTarget = "all" | "active" | "pending" | "volunteers" | "speakers"

export interface Announcement {
  id: string
  title: string
  content: string
  date: string
  createdAt?: string
  publishDate?: string
  priority: AnnouncementPriority
  author: string
  pinned: boolean
  category: string
  target: AnnouncementTarget
  status: "draft" | "published" | "scheduled"
}

export interface ForumCategory {
  id: string
  name: string
  description: string
  postCount: number
  icon: string
}

export interface ForumPost {
  id: string
  title: string
  content: string
  authorId: string
  authorName: string
  authorIcPassport?: string
  authorInstitution?: string
  authorMembershipNumber?: string | null
  authorApplicationId?: string
  authorAvatar?: string
  date: string
  categoryId: string
  categoryName: string
  replies: ForumReply[]
  likes: number
  liked?: boolean
  views: number
  isPinned: boolean
  isLocked: boolean
  status?: "active" | "hidden" | "flagged"
}

export interface ForumReply {
  id: string
  content: string
  authorId: string
  authorName: string
  authorAvatar?: string
  date: string
  likes: number
  liked?: boolean
  parentReplyId?: string
  parentAuthorName?: string
}

export interface Message {
  id: string
  from: string
  fromName: string
  fromAvatar?: string
  fromIcPassport?: string
  fromInstitution?: string
  fromMembershipNumber?: string | null
  fromApplicationId?: string
  to: string
  toName: string
  toIcPassport?: string
  toInstitution?: string
  toMembershipNumber?: string | null
  toApplicationId?: string
  subject: string
  content: string
  date: string
  read: boolean
  starred: boolean
}

export interface PortalNotification {
  id: string
  type: string
  title: string
  message: string
  href?: string
  read: boolean
  createdAt: string
}

// Certificate Types
export type CertificateType = "membership" | "event" | "achievement" | "completion"

export interface Certificate {
  id: string
  memberId: string
  memberName: string
  type: CertificateType
  title: string
  issueDate: string
  expiryDate?: string
  templateId: string
  eventId?: string
  verificationCode: string
}

export interface CertificateTemplate {
  id: string
  name: string
  type: CertificateType
  description: string
  previewImage?: string
}

// Report Types
export type ReportType = "membership" | "events" | "engagement" | "financial"

export interface Report {
  id: string
  name: string
  type: ReportType
  dateRange: {
    start: string
    end: string
  }
  generatedAt: string
  generatedBy: string
}

// Activity Types
export interface Activity {
  id: string
  type: "registration" | "renewal" | "event_signup" | "forum_post" | "certificate_issued"
  description: string
  memberId?: string
  memberName?: string
  date: string
  metadata?: Record<string, unknown>
}

// Dashboard Stats
export interface DashboardStats {
  totalMembers: number
  activeMembers: number
  pendingApplications: number
  upcomingEvents: number
  membershipGrowth: number
  engagementRate: number
}

// Navigation Types
export interface NavItem {
  title: string
  href: string
  icon: string
  badge?: number
}
