import type { Certificate } from "@/lib/types"
import type { MemberProfile } from "@/lib/member-profile"

export function buildMembershipCertificate(
  profile: MemberProfile
): Certificate | null {
  if (
    !profile.certificateIssued ||
    !profile.certificateNumber ||
    profile.approvalStatus !== "approved" ||
    profile.paymentStatus !== "verified"
  ) {
    return null
  }

  return {
    id: profile.applicationId,
    memberId: profile.memberId ?? profile.icPassport,
    memberName: profile.fullName,
    type: "membership",
    title: `${profile.membershipLabel} Certificate`,
    issueDate:
      profile.certificateIssueDate ??
      profile.approvalDate ??
      profile.joinDate,
    expiryDate: profile.expiryDate ?? undefined,
    templateId: "membership",
    verificationCode: profile.certificateNumber,
  }
}

export function getCertificateStatus(profile: MemberProfile) {
  const certificate = buildMembershipCertificate(profile)

  if (!certificate) {
    if (profile.approvalStatus === "pending") return "pending" as const
    if (
      profile.paymentStatus === "pending" ||
      profile.paymentStatus === "pending_verification"
    ) {
      return "pending" as const
    }
    if (
      profile.approvalStatus === "approved" &&
      profile.paymentStatus === "verified" &&
      !profile.certificateIssued
    ) {
      return "pending" as const
    }
    return "unavailable" as const
  }

  if (profile.status === "inactive" || profile.accountActive === false) {
    return "inactive" as const
  }

  if (
    profile.status === "expired" ||
    (!profile.isLifetime &&
      profile.expiryDate &&
      new Date(profile.expiryDate) < new Date())
  ) {
    return "expired" as const
  }

  if (profile.status !== "active") return "inactive" as const

  return "valid" as const
}

export function formatCertificateNumber(year: number, sequence: number) {
  return `PECAMP-${year}-M${String(sequence).padStart(3, "0")}`
}

export function buildCertificateNumber(
  memberId: string,
  issueDate?: Date | string | null
) {
  const parsed = issueDate ? new Date(issueDate) : new Date()
  const year = Number.isNaN(parsed.getTime())
    ? new Date().getFullYear()
    : parsed.getFullYear()
  return `PECAMP-${year}-${memberId.trim().toUpperCase()}`
}
