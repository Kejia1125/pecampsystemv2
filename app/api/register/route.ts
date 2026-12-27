import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import {
  generateApplicationId,
  hashPassword,
  normalizeIcPassport,
} from "@/lib/auth"
import {
  getMembershipFee,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getPasswordPolicyError } from "@/lib/password-policy"
import {
  resolveOrganisationName,
  submitOrganisationReview,
} from "@/lib/organisation"
import { saveProofFile } from "@/lib/upload"
import { notifyAdminNewApplication, trySendEmail } from "@/lib/email"
import { logSystemActivity, logSystemError } from "@/lib/system-log"
import {
  EXISTING_ACCOUNT_MESSAGE,
  getExistingAccountConflict,
  releaseRejectedAccounts,
} from "@/lib/existing-account"

export async function POST(request: Request) {
  try {
    const formData = await request.formData()

    const fullName = formData.get("fullName")?.toString() ?? ""
    const icPassport = formData.get("icPassport")?.toString() ?? ""
    const email = formData.get("email")?.toString() ?? ""
    const phone = formData.get("phone")?.toString() ?? ""
    const dateOfBirth = formData.get("dateOfBirth")?.toString() ?? ""
    const gender = formData.get("gender")?.toString() ?? ""
    const occupation = formData.get("occupation")?.toString() ?? ""
    const company = formData.get("company")?.toString() ?? ""
    const membershipType = formData.get("membershipType")?.toString() ?? ""
    const password = formData.get("password")?.toString() ?? ""
    const paymentRemarks = formData.get("paymentRemarks")?.toString()?.trim() ?? ""
    const proofFile = formData.get("proofOfPayment")

    const required = {
      fullName,
      icPassport,
      email,
      phone,
      dateOfBirth,
      gender,
      occupation,
      company,
      membershipType,
      password,
    }

    for (const [key, value] of Object.entries(required)) {
      if (!value.trim()) {
        return NextResponse.json({ error: `${key} is required` }, { status: 400 })
      }
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 })
    }

    await connectDB()

    const existingAccount = await getExistingAccountConflict({
      icPassport,
      email,
    })
    if (existingAccount) {
      return NextResponse.json(existingAccount, { status: 409 })
    }

    await releaseRejectedAccounts({ icPassport, email })

    const passwordError = getPasswordPolicyError(password)
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 })
    }

    const typedMembershipType = membershipType as RegistrationMembershipType
    if (typedMembershipType === "fellowship") {
      return NextResponse.json(
        { error: "Fellowship membership can only be added by an administrator" },
        { status: 400 }
      )
    }
    const amount = getMembershipFee(typedMembershipType)

    if (!(proofFile instanceof File) || proofFile.size === 0) {
      return NextResponse.json(
        { error: "Payment receipt is required (PDF, JPG, or PNG)" },
        { status: 400 }
      )
    }

    const ic = normalizeIcPassport(icPassport)

    const applicationId = generateApplicationId()
    const passwordHash = await hashPassword(password)
    const organisation = await resolveOrganisationName(company)
    const saved = await saveProofFile(proofFile, applicationId)

    const application = await MembershipApplicationModel.create({
      applicationId,
      fullName: fullName.trim(),
      icPassport: ic,
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      dateOfBirth,
      gender,
      occupation: occupation.trim(),
      company: organisation.name,
      membershipType: typedMembershipType,
      passwordHash,
      approvalStatus: "pending",
      paymentStatus: "pending_verification",
      paymentAmount: amount,
      proofOfPaymentPath: saved.storedPath,
      proofOfPaymentOriginalName: saved.originalName,
      proofOfPaymentMimeType: saved.mimeType,
      paymentRemarks: paymentRemarks || undefined,
      accountActive: false,
    })

    if (organisation.needsReview) {
      await submitOrganisationReview({
        submittedName: organisation.name,
        memberName: application.fullName,
        memberIc: application.icPassport,
        applicationId: application.applicationId,
        memberRecordId: application._id.toString(),
        source: "registration",
      })
    }

    await AdminNotificationModel.create({
      type: "new_application",
      applicationId: application.applicationId,
      memberName: application.fullName,
      message: `New membership application from ${application.fullName} (${application.applicationId}) requires payment verification.`,
    })

    after(() =>
      trySendEmail(
        () => notifyAdminNewApplication(application.applicationId, application.fullName),
        `admin application notice for ${application.applicationId}`
      )
    )

    await logSystemActivity(
      "membership_application_submitted",
      `${application.fullName} submitted a membership application`,
      {
        actorName: application.fullName,
        actorRole: "applicant",
        path: "/api/register",
        method: "POST",
      }
    )

    return NextResponse.json({
      applicationId: application.applicationId,
      redirectUrl: `/register/confirmation?applicationId=${application.applicationId}`,
    })
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return NextResponse.json(
        { error: EXISTING_ACCOUNT_MESSAGE },
        { status: 409 }
      )
    }

    const message =
      error instanceof Error ? error.message : "Registration failed"
    await logSystemError("registration_error", error, {
      path: "/api/register",
      method: "POST",
      statusCode: 500,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
