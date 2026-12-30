import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getMembershipLabel } from "@/lib/membership-config"
import { formatPaymentStatus, formatApprovalStatus } from "@/lib/payment-config"
import {
  ALL_MEMBERSHIP_OPTIONS,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  addApprovedOrganisation,
  resolveOrganisationName,
} from "@/lib/organisation"
import {
  EXISTING_ACCOUNT_MESSAGE,
  findExistingMemberByEmail,
} from "@/lib/existing-account"
import { assignMemberIdIfMissing } from "@/lib/member-id"
import { buildCertificateNumber } from "@/lib/certificate-utils"
import {
  applyBackgroundFields,
  getBackgroundFieldError,
  readBackgroundFields,
  serializeBackgroundFields,
} from "@/lib/membership-background"
import { getMembershipTenure } from "@/lib/membership-eligibility"

function serializeMember(app: {
  _id: { toString(): string }
  applicationId: string
  memberId?: string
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
  studentProofPath?: string
  studentProofOriginalName?: string
  studentProofMimeType?: string
  membershipType: RegistrationMembershipType
  applicationDate: Date
  approvalStatus: string
  approvalDate?: Date
  adminRemarks?: string
  paymentStatus: string
  paymentAmount: number
  accountActive: boolean
}) {
  return {
    id: app._id.toString(),
    applicationId: app.applicationId,
    memberId: app.memberId ?? null,
    fullName: app.fullName,
    icPassport: app.icPassport,
    email: app.email,
    phone: app.phone,
    dateOfBirth: app.dateOfBirth,
    gender: app.gender,
    occupation: app.occupation,
    company: app.company,
    ...serializeBackgroundFields(app),
    membershipType: app.membershipType,
    memberSince: getMembershipTenure(app.applicationDate).memberSince,
    memberSinceYear: getMembershipTenure(app.applicationDate).memberSinceYear,
    consecutiveMembershipYears: getMembershipTenure(app.applicationDate)
      .consecutiveYears,
    membershipLabel: getMembershipLabel(app.membershipType),
    applicationDate: app.applicationDate,
    approvalStatus: app.approvalStatus,
    approvalStatusLabel: formatApprovalStatus(app.approvalStatus),
    approvalDate: app.approvalDate,
    adminRemarks: app.adminRemarks ?? "",
    paymentStatus: app.paymentStatus,
    paymentStatusLabel: formatPaymentStatus(app.paymentStatus),
    paymentAmount: app.paymentAmount,
    accountActive: app.accountActive,
    studentProof: app.studentProofPath
      ? {
          originalName: app.studentProofOriginalName ?? "Student proof",
          viewUrl: `/api/uploads/proofs/${app.studentProofPath.split("/").pop()}`,
          mimeType: app.studentProofMimeType,
        }
      : null,
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    await connectDB()

    const application = await MembershipApplicationModel.findById(id)
    if (!application) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    return NextResponse.json(serializeMember(application))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load member"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    const body = await request.json()

    await connectDB()

    const application = await MembershipApplicationModel.findById(id)
    if (!application) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }

    const {
      fullName,
      email,
      phone,
      dateOfBirth,
      gender,
      occupation,
      company,
      membershipType,
      approvalStatus,
      accountActive,
      adminRemarks,
    } = body as {
      fullName?: string
      email?: string
      phone?: string
      dateOfBirth?: string
      gender?: string
      occupation?: string
      company?: string
      membershipType?: RegistrationMembershipType
      approvalStatus?: "pending" | "approved" | "rejected"
      accountActive?: boolean
      adminRemarks?: string
    }
    const backgroundFields = readBackgroundFields(body as Record<string, unknown>)

    if (fullName !== undefined) {
      if (!fullName.trim()) {
        return NextResponse.json({ error: "Full name is required" }, { status: 400 })
      }
      application.fullName = fullName.trim()
    }

    if (email !== undefined) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ error: "Invalid email address" }, { status: 400 })
      }
      const existingEmail = await findExistingMemberByEmail(email, id)
      if (existingEmail) {
        return NextResponse.json(
          { error: EXISTING_ACCOUNT_MESSAGE, fields: { email: EXISTING_ACCOUNT_MESSAGE } },
          { status: 409 }
        )
      }
      application.email = email.trim().toLowerCase()
    }

    if (phone !== undefined) {
      if (!phone.trim()) {
        return NextResponse.json({ error: "Phone is required" }, { status: 400 })
      }
      application.phone = phone.trim()
    }

    if (dateOfBirth !== undefined) {
      if (!dateOfBirth.trim()) {
        return NextResponse.json({ error: "Date of birth is required" }, { status: 400 })
      }
      application.dateOfBirth = dateOfBirth.trim()
    }
    if (gender !== undefined) {
      const normalizedGender = gender.trim().toLowerCase()
      if (!["male", "female"].includes(normalizedGender)) {
        return NextResponse.json({ error: "Invalid gender" }, { status: 400 })
      }
      application.gender = normalizedGender
    }
    if (occupation !== undefined) {
      if (!occupation.trim()) {
        return NextResponse.json({ error: "Occupation is required" }, { status: 400 })
      }
      application.occupation = occupation.trim()
    }
    if (company !== undefined) {
      const nextType = membershipType ?? application.membershipType
      const companyValue =
        nextType === "student"
          ? backgroundFields.university || company
          : company
      if (!companyValue.trim()) {
        return NextResponse.json(
          {
            error:
              nextType === "student"
                ? "University is required"
                : "Organisation is required",
          },
          { status: 400 }
        )
      }
      const organisation = await resolveOrganisationName(companyValue)
      if (organisation.needsReview) {
        await addApprovedOrganisation(organisation.name)
      }
      application.company = organisation.name
    }

    if (membershipType !== undefined) {
      if (!ALL_MEMBERSHIP_OPTIONS.some((option) => option.value === membershipType)) {
        return NextResponse.json({ error: "Invalid membership type" }, { status: 400 })
      }
      application.membershipType = membershipType
      if (membershipType === "fellowship") {
        application.paymentAmount = 0
        application.paymentStatus = "verified"
        application.accountActive = true
      }
      if (application.memberId) {
        application.certificateMemberId = application.memberId
        if (application.certificateIssued) {
          application.certificateNumber = buildCertificateNumber(
            application.memberId,
            application.certificateIssueDate
          )
        }
      }
    }

    if (approvalStatus !== undefined) {
      if (approvalStatus === "approved") {
        if (application.paymentStatus !== "verified") {
          return NextResponse.json(
            { error: "Payment must be verified before membership approval" },
            { status: 400 }
          )
        }
        await assignMemberIdIfMissing(application)
      }
      application.approvalStatus = approvalStatus
      if (approvalStatus === "approved" && !application.approvalDate) {
        application.approvalDate = new Date()
      }
    }

    if (accountActive !== undefined) {
      application.accountActive = accountActive
    }

    if (adminRemarks !== undefined) {
      application.adminRemarks = adminRemarks.trim() || undefined
    }

    const backgroundKeys = [
      "university",
      "programmeOfStudy",
      "fieldOfStudy",
      "academicQualifications",
      "professionalBackground",
      "fieldOfExpertise",
    ]
    const bodyHasBackgroundKeys = backgroundKeys.some((key) => key in (body as object))
    if (bodyHasBackgroundKeys && Object.values(backgroundFields).some(Boolean)) {
      const backgroundError = getBackgroundFieldError(
        application.membershipType,
        backgroundFields
      )
      if (backgroundError) {
        return NextResponse.json({ error: backgroundError }, { status: 400 })
      }
      applyBackgroundFields(
        application,
        application.membershipType,
        backgroundFields
      )
    }

    if (application.membershipType === "student" && application.university?.trim()) {
      const organisation = await resolveOrganisationName(application.university)
      if (organisation.needsReview) {
        await addApprovedOrganisation(organisation.name)
      }
      application.company = organisation.name
      application.university = organisation.name
    }

    await application.save()

    return NextResponse.json({
      success: true,
      member: serializeMember(application),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update member"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
