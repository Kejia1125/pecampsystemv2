import type { MemberStatus } from "@/lib/types"
import {
  isNonExpiringMembership,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { formatIsoDate } from "@/lib/date-format"

export type MemberProfile = {
  id: string
  applicationId: string
  memberId: string | null
  fullName: string
  icPassport: string
  email: string
  phone: string
  dateOfBirth: string
  gender: string
  occupation: string
  company: string
  university?: string
  programmeOfStudy?: string
  fieldOfStudy?: string
  academicQualifications?: string
  professionalBackground?: string
  fieldOfExpertise?: string
  membershipType: RegistrationMembershipType
  membershipLabel: string
  approvalStatus: "pending" | "approved" | "rejected"
  approvalStatusLabel: string
  paymentStatus: "pending" | "pending_verification" | "verified" | "rejected"
  paymentStatusLabel: string
  accountActive: boolean
  status: MemberStatus
  hasFullAccess: boolean
  canRenew: boolean
  accessLimitedReason: string | null
  applicationDate: string
  approvalDate: string | null
  joinDate: string
  expiryDate: string | null
  isLifetime: boolean
  lifetimeEligible?: boolean
  consecutiveAnnualYears?: number
  memberSince?: string | null
  memberSinceYear?: number | null
  consecutiveMembershipYears?: number
  studentProof?: { originalName: string; viewUrl: string } | null
  paymentAmount: number
  hasPendingRenewal: boolean
  pendingRenewalId: string | null
  certificateIssued: boolean
  certificateNumber: string | null
  certificateIssueDate: string | null
  certificateRecipientName?: string | null
  certificateMemberId?: string | null
  certificateTitle?: string | null
  certificateCertifyLine?: string | null
  certificateSocietyLine?: string | null
  certificateChairName?: string | null
  certificateChairRole?: string | null
  certificateSecretaryName?: string | null
  certificateSecretaryRole?: string | null
}

export type MemberPaymentRecord = {
  id: string
  memberId: string | null
  referenceId: string
  paymentType: "registration" | "renewal"
  membershipLabel: string
  amount: number
  paymentDate: string
  paymentStatus: "pending" | "pending_verification" | "verified" | "rejected"
  paymentStatusLabel: string
  rejectionReason?: string
  receiptNumber: string
  paymentVerifiedDate?: string | null
  paymentMethod?: string | null
  paymentMethodLabel?: string | null
  transactionId?: string | null
  gatewayReference?: string | null
}

export function computeMemberExpiryDate(
  membershipType: RegistrationMembershipType,
  approvalDate?: Date | string | null
): Date | null {
  if (isNonExpiringMembership(membershipType)) return null
  if (!approvalDate) return null
  const base = new Date(approvalDate)
  const expiry = new Date(base)
  expiry.setFullYear(expiry.getFullYear() + 1)
  return expiry
}

export function isMembershipActive(
  approvalStatus: string,
  membershipType: RegistrationMembershipType,
  approvalDate?: Date | string | null
): boolean {
  if (approvalStatus !== "approved") return false
  if (isNonExpiringMembership(membershipType)) return true
  const expiry = computeMemberExpiryDate(membershipType, approvalDate)
  if (!expiry) return false
  return expiry.getTime() >= Date.now()
}

export function deriveMemberStatus(
  approvalStatus: string,
  membershipType: RegistrationMembershipType,
  approvalDate?: Date | string | null,
  accountActive = true
): MemberStatus {
  if (approvalStatus === "approved") {
    if (!accountActive) return "inactive"
    return isMembershipActive(approvalStatus, membershipType, approvalDate)
      ? "active"
      : "expired"
  }
  if (approvalStatus === "rejected") {
    return "suspended"
  }
  return "pending"
}

export function formatDisplayDate(dateString: string | null | undefined) {
  return formatIsoDate(dateString)
}

export function formatMemberDate(dateString: string | null | undefined) {
  return formatIsoDate(dateString)
}

export function formatMemberDateShort(dateString: string | null | undefined) {
  return formatIsoDate(dateString)
}

export function getDaysUntilExpiry(expiryDate: string | null) {
  if (!expiryDate) return null
  return Math.ceil(
    (new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  )
}

export function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
}

export function capitalize(text: string) {
  if (!text) return text
  return text.charAt(0).toUpperCase() + text.slice(1)
}
