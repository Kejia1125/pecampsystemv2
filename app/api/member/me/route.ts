import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import {
  getSession,
  hashPassword,
  normalizeIcPassport,
  verifyPassword,
} from "@/lib/auth"
import { getMembershipLabel, isNonExpiringMembership } from "@/lib/membership-config"
import { formatPaymentStatus, formatApprovalStatus } from "@/lib/payment-config"
import {
  computeMemberExpiryDate,
  deriveMemberStatus,
} from "@/lib/member-profile"
import { getMemberAccessState } from "@/lib/member-access"
import {
  getMembershipTenure,
  getOrdinaryLifetimeEligibility,
} from "@/lib/membership-eligibility"
import {
  applyBackgroundFields,
  getBackgroundFieldError,
  readBackgroundFields,
  serializeBackgroundFields,
} from "@/lib/membership-background"
import { sendPasswordChangedEmail, trySendEmail } from "@/lib/email"
import { getPasswordPolicyError } from "@/lib/password-policy"
import {
  organisationKey,
  resolveOrganisationName,
  submitOrganisationReview,
} from "@/lib/organisation"
import {
  EXISTING_ACCOUNT_MESSAGE,
  findExistingMemberByEmail,
} from "@/lib/existing-account"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const ic = normalizeIcPassport(session.icPassport)
    const member = await MembershipApplicationModel.findOne({
      $or: [{ icPassport: session.icPassport }, { icPassport: ic }],
    })

    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    const expiryDate = computeMemberExpiryDate(
      member.membershipType,
      member.approvalDate ?? member.applicationDate
    )

    const pendingRenewal = await MembershipRenewalModel.findOne({
      icPassport: member.icPassport,
      paymentStatus: { $in: ["pending", "pending_verification"] },
    }).sort({ submittedDate: -1 })
    const lifetimeEligibility = await getOrdinaryLifetimeEligibility(member)
    const studentProofFilename = member.studentProofPath?.split("/").pop()

    return NextResponse.json({
      id: member._id.toString(),
      applicationId: member.applicationId,
      memberId: member.memberId ?? null,
      fullName: member.fullName,
      icPassport: member.icPassport,
      email: member.email,
      phone: member.phone,
      dateOfBirth: member.dateOfBirth,
      gender: member.gender,
      occupation: member.occupation,
      company: member.company,
      ...serializeBackgroundFields(member),
      membershipType: member.membershipType,
      membershipLabel: getMembershipLabel(member.membershipType),
      approvalStatus: member.approvalStatus,
      approvalStatusLabel: formatApprovalStatus(member.approvalStatus),
      paymentStatus: member.paymentStatus,
      paymentStatusLabel: formatPaymentStatus(member.paymentStatus),
      accountActive: member.accountActive,
      status: deriveMemberStatus(
        member.approvalStatus,
        member.membershipType,
        member.approvalDate ?? member.applicationDate,
        member.accountActive
      ),
      hasFullAccess: getMemberAccessState(member).hasFullAccess,
      canRenew: getMemberAccessState(member).canRenew,
      accessLimitedReason: getMemberAccessState(member).limitedReason,
      applicationDate: member.applicationDate,
      approvalDate: member.approvalDate ?? null,
      joinDate: member.approvalDate ?? member.applicationDate,
      expiryDate: expiryDate?.toISOString() ?? null,
      isLifetime: isNonExpiringMembership(member.membershipType),
      lifetimeEligible: lifetimeEligibility.eligible,
      consecutiveAnnualYears: lifetimeEligibility.consecutiveYears,
      memberSince: getMembershipTenure(member.applicationDate).memberSince,
      memberSinceYear: getMembershipTenure(member.applicationDate).memberSinceYear,
      consecutiveMembershipYears: getMembershipTenure(member.applicationDate)
        .consecutiveYears,
      studentProof: studentProofFilename
        ? {
            originalName: member.studentProofOriginalName ?? studentProofFilename,
            viewUrl: `/api/uploads/proofs/${studentProofFilename}`,
          }
        : null,
      paymentAmount: member.paymentAmount,
      hasPendingRenewal: Boolean(pendingRenewal),
      pendingRenewalId: pendingRenewal?.renewalId ?? null,
      certificateIssued: Boolean(member.certificateIssued),
      certificateNumber: member.certificateNumber ?? null,
      certificateIssueDate: member.certificateIssueDate?.toISOString() ?? null,
      certificateRecipientName: member.certificateRecipientName ?? null,
      certificateMemberId: member.certificateMemberId ?? null,
      certificateTitle: member.certificateTitle ?? null,
      certificateCertifyLine: member.certificateCertifyLine ?? null,
      certificateSocietyLine: member.certificateSocietyLine ?? null,
      certificateChairName: member.certificateChairName ?? null,
      certificateChairRole: member.certificateChairRole ?? null,
      certificateSecretaryName: member.certificateSecretaryName ?? null,
      certificateSecretaryRole: member.certificateSecretaryRole ?? null,
    }, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load member"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

async function findMember(icPassport: string) {
  const ic = normalizeIcPassport(icPassport)
  return MembershipApplicationModel.findOne({
    $or: [{ icPassport }, { icPassport: ic }],
  })
}

export async function PATCH(request: Request) {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const {
      fullName,
      email,
      phone,
      dateOfBirth,
      gender,
      occupation,
      company,
      currentPassword,
      newPassword,
    } = body as {
      fullName?: string
      email?: string
      phone?: string
      dateOfBirth?: string
      gender?: string
      occupation?: string
      company?: string
      currentPassword?: string
      newPassword?: string
    }
    const backgroundFields = readBackgroundFields(body as Record<string, unknown>)

    await connectDB()

    const member = await findMember(session.icPassport)
    if (!member) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    if (currentPassword || newPassword) {
      if (!currentPassword || !newPassword) {
        return NextResponse.json(
          { error: "Current and new password are required" },
          { status: 400 }
        )
      }
      const passwordError = getPasswordPolicyError(newPassword)
      if (passwordError) {
        return NextResponse.json({ error: passwordError }, { status: 400 })
      }

      const valid = await verifyPassword(currentPassword, member.passwordHash)
      if (!valid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        )
      }

      member.passwordHash = await hashPassword(newPassword)
    } else {
      if (
        !fullName?.trim() ||
        !email?.trim() ||
        !phone?.trim() ||
        !dateOfBirth?.trim() ||
        !gender?.trim() ||
        !occupation?.trim() ||
        (member.membershipType !== "student" && !company?.trim())
      ) {
        return NextResponse.json(
          { error: "All profile fields are required" },
          { status: 400 }
        )
      }

      const existingBackground = serializeBackgroundFields(member)
      const hasExistingBackground =
        member.membershipType === "student"
          ? Boolean(
              existingBackground.university ||
                existingBackground.programmeOfStudy ||
                existingBackground.fieldOfStudy
            )
          : Boolean(
              existingBackground.academicQualifications ||
                existingBackground.professionalBackground ||
                existingBackground.fieldOfExpertise
            )
      const submittedBackground = Object.values(backgroundFields).some(Boolean)
      if (hasExistingBackground || submittedBackground) {
        const backgroundError = getBackgroundFieldError(
          member.membershipType,
          backgroundFields
        )
        if (backgroundError) {
          return NextResponse.json({ error: backgroundError }, { status: 400 })
        }
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return NextResponse.json(
          { error: "Please enter a valid email address" },
          { status: 400 }
        )
      }

      const existingEmail = await findExistingMemberByEmail(
        email,
        member._id.toString()
      )
      if (existingEmail) {
        return NextResponse.json(
          {
            error: EXISTING_ACCOUNT_MESSAGE,
            fields: { email: EXISTING_ACCOUNT_MESSAGE },
          },
          { status: 409 }
        )
      }

      if (!["male", "female"].includes(gender.trim())) {
        return NextResponse.json({ error: "Invalid gender" }, { status: 400 })
      }

      member.fullName = fullName.trim()
      member.email = email.trim().toLowerCase()
      member.phone = phone.trim()
      member.dateOfBirth = dateOfBirth.trim()
      member.gender = gender.trim()
      member.occupation = occupation.trim()
      if (hasExistingBackground || submittedBackground) {
        applyBackgroundFields(member, member.membershipType, backgroundFields)
      }

      const previousCompany = member.company
      const organisationName =
        member.membershipType === "student"
          ? member.university?.trim() || company?.trim() || ""
          : company?.trim() || ""
      if (!organisationName) {
        return NextResponse.json(
          {
            error:
              member.membershipType === "student"
                ? "University is required"
                : "Organisation is required",
          },
          { status: 400 }
        )
      }
      const organisation = await resolveOrganisationName(organisationName)
      member.company = organisation.name
      if (member.membershipType === "student") {
        member.university = organisation.name
      }
      if (
        organisation.needsReview &&
        organisationKey(organisation.name) !== organisationKey(previousCompany)
      ) {
        await submitOrganisationReview({
          submittedName: organisation.name,
          memberName: member.fullName,
          memberIc: member.icPassport,
          applicationId: member.applicationId,
          memberRecordId: member._id.toString(),
          source: "profile",
        })
      }
    }

    await member.save()

    if (currentPassword || newPassword) {
      await trySendEmail(
        () => sendPasswordChangedEmail(member.email, member.fullName),
        `password changed email for ${member.email}`
      )
    }

    const expiryDate = computeMemberExpiryDate(
      member.membershipType,
      member.approvalDate ?? member.applicationDate
    )

    const pendingRenewal = await MembershipRenewalModel.findOne({
      icPassport: member.icPassport,
      paymentStatus: { $in: ["pending", "pending_verification"] },
    }).sort({ submittedDate: -1 })
    const lifetimeEligibility = await getOrdinaryLifetimeEligibility(member)
    const studentProofFilename = member.studentProofPath?.split("/").pop()

    return NextResponse.json({
      id: member._id.toString(),
      applicationId: member.applicationId,
      memberId: member.memberId ?? null,
      fullName: member.fullName,
      icPassport: member.icPassport,
      email: member.email,
      phone: member.phone,
      dateOfBirth: member.dateOfBirth,
      gender: member.gender,
      occupation: member.occupation,
      company: member.company,
      ...serializeBackgroundFields(member),
      membershipType: member.membershipType,
      membershipLabel: getMembershipLabel(member.membershipType),
      approvalStatus: member.approvalStatus,
      approvalStatusLabel: formatApprovalStatus(member.approvalStatus),
      paymentStatus: member.paymentStatus,
      paymentStatusLabel: formatPaymentStatus(member.paymentStatus),
      accountActive: member.accountActive,
      status: deriveMemberStatus(
        member.approvalStatus,
        member.membershipType,
        member.approvalDate ?? member.applicationDate,
        member.accountActive
      ),
      hasFullAccess: getMemberAccessState(member).hasFullAccess,
      canRenew: getMemberAccessState(member).canRenew,
      accessLimitedReason: getMemberAccessState(member).limitedReason,
      applicationDate: member.applicationDate,
      approvalDate: member.approvalDate ?? null,
      joinDate: member.approvalDate ?? member.applicationDate,
      expiryDate: expiryDate?.toISOString() ?? null,
      isLifetime: isNonExpiringMembership(member.membershipType),
      lifetimeEligible: lifetimeEligibility.eligible,
      consecutiveAnnualYears: lifetimeEligibility.consecutiveYears,
      memberSince: getMembershipTenure(member.applicationDate).memberSince,
      memberSinceYear: getMembershipTenure(member.applicationDate).memberSinceYear,
      consecutiveMembershipYears: getMembershipTenure(member.applicationDate)
        .consecutiveYears,
      studentProof: studentProofFilename
        ? {
            originalName: member.studentProofOriginalName ?? studentProofFilename,
            viewUrl: `/api/uploads/proofs/${studentProofFilename}`,
          }
        : null,
      paymentAmount: member.paymentAmount,
      hasPendingRenewal: Boolean(pendingRenewal),
      pendingRenewalId: pendingRenewal?.renewalId ?? null,
      certificateIssued: Boolean(member.certificateIssued),
      certificateNumber: member.certificateNumber ?? null,
      certificateIssueDate: member.certificateIssueDate?.toISOString() ?? null,
      certificateRecipientName: member.certificateRecipientName ?? null,
      certificateMemberId: member.certificateMemberId ?? null,
      certificateTitle: member.certificateTitle ?? null,
      certificateCertifyLine: member.certificateCertifyLine ?? null,
      certificateSocietyLine: member.certificateSocietyLine ?? null,
      certificateChairName: member.certificateChairName ?? null,
      certificateChairRole: member.certificateChairRole ?? null,
      certificateSecretaryName: member.certificateSecretaryName ?? null,
      certificateSecretaryRole: member.certificateSecretaryRole ?? null,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update profile"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
