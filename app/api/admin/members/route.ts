import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import {
  generateApplicationId,
  hashPassword,
  normalizeIcPassport,
} from "@/lib/auth"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { sendFellowInviteEmail } from "@/lib/email"
import {
  generateInviteToken,
  getAppUrl,
  hashInviteToken,
  INVITE_EXPIRY_MS,
} from "@/lib/invite"
import { getMembershipFee } from "@/lib/membership-config"
import { createApplicationWithMemberId, ensureMemberIds } from "@/lib/member-id"
import {
  addApprovedOrganisation,
  resolveOrganisationName,
} from "@/lib/organisation"
import {
  getExistingAccountConflict,
  releaseRejectedAccounts,
} from "@/lib/existing-account"
import {
  getBackgroundFieldError,
  readBackgroundFields,
} from "@/lib/membership-background"

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const fullName = body.fullName?.toString() ?? ""
    const icPassport = body.icPassport?.toString() ?? ""
    const email = body.email?.toString() ?? ""
    const phone = body.phone?.toString() ?? ""
    const dateOfBirth = body.dateOfBirth?.toString() ?? ""
    const gender = body.gender?.toString() ?? ""
    const occupation = body.occupation?.toString() ?? ""
    const company = body.company?.toString() ?? ""
    const membershipType = body.membershipType?.toString() ?? "fellowship"
    const backgroundFields = readBackgroundFields(body as Record<string, unknown>)

    const required = {
      fullName,
      icPassport,
      email,
      phone,
      dateOfBirth,
      gender,
      occupation,
      company,
      academicQualifications: backgroundFields.academicQualifications ?? "",
      professionalBackground: backgroundFields.professionalBackground ?? "",
      fieldOfExpertise: backgroundFields.fieldOfExpertise ?? "",
    }

    for (const [key, value] of Object.entries(required)) {
      if (!value.trim()) {
        return NextResponse.json({ error: `${key} is required` }, { status: 400 })
      }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 })
    }

    if (membershipType !== "fellowship") {
      return NextResponse.json(
        { error: "Admin can add members with fellowship type" },
        { status: 400 }
      )
    }

    const backgroundError = getBackgroundFieldError("fellowship", backgroundFields)
    if (backgroundError) {
      return NextResponse.json({ error: backgroundError }, { status: 400 })
    }

    const ic = normalizeIcPassport(icPassport)
    await connectDB()
    await ensureMemberIds()

    const existingAccount = await getExistingAccountConflict({
      icPassport,
      email,
    })
    if (existingAccount) {
      return NextResponse.json(existingAccount, { status: 409 })
    }

    await releaseRejectedAccounts({ icPassport, email })

    const inviteToken = generateInviteToken()
    const applicationId = generateApplicationId()
    const now = new Date()
    const passwordHash = await hashPassword(generateInviteToken())
    const organisation = await resolveOrganisationName(company)
    if (organisation.needsReview) {
      await addApprovedOrganisation(organisation.name)
    }

    const application = await createApplicationWithMemberId({
      applicationId,
      fullName: fullName.trim(),
      icPassport: ic,
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      dateOfBirth,
      gender,
      occupation: occupation.trim(),
      company: organisation.name,
      academicQualifications: backgroundFields.academicQualifications,
      professionalBackground: backgroundFields.professionalBackground,
      fieldOfExpertise: backgroundFields.fieldOfExpertise,
      membershipType: "fellowship",
      passwordHash,
      mustSetPassword: true,
      inviteTokenHash: hashInviteToken(inviteToken),
      inviteExpiresAt: new Date(Date.now() + INVITE_EXPIRY_MS),
      applicationDate: now,
      approvalStatus: "approved",
      approvalDate: now,
      paymentStatus: "verified",
      paymentAmount: getMembershipFee("fellowship"),
      paymentVerifiedDate: now,
      accountActive: true,
      certificateIssued: false,
    })

    const inviteUrl = `${getAppUrl(request)}/invite/set-password?token=${inviteToken}`
    try {
      await sendFellowInviteEmail({
        to: email.trim().toLowerCase(),
        fullName: fullName.trim(),
        icPassport: ic,
        memberId: application.memberId,
        inviteUrl,
      })
    } catch (emailError) {
      const emailMessage =
        emailError instanceof Error
          ? emailError.message
          : "Failed to send invitation email"
      return NextResponse.json(
        {
          error: `Fellow was added, but the invitation email could not be sent. ${emailMessage}`,
          applicationId,
          memberId: application.memberId,
          inviteUrl,
          email: email.trim().toLowerCase(),
        },
        { status: 502 }
      )
    }

    return NextResponse.json({
      success: true,
      applicationId,
      memberId: application.memberId,
      inviteUrl,
      email: email.trim().toLowerCase(),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to add fellow"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
