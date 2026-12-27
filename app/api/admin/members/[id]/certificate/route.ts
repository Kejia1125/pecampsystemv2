import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { formatCertificateNumber } from "@/lib/certificate-utils"
import { hasFullMemberAccess } from "@/lib/member-access"
import { createMemberNotification } from "@/lib/notification-utils"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  applyCertificateTemplate,
  getCertificateTemplate,
} from "@/lib/certificate-template"
import type { RegistrationMembershipType } from "@/lib/membership-config"

function readText(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

async function loadIssuableMember(id: string) {
  const application = await MembershipApplicationModel.findById(id)
  if (!application) {
    return {
      error: NextResponse.json({ error: "Member not found" }, { status: 404 }),
    }
  }

  if (application.approvalStatus !== "approved") {
    return {
      error: NextResponse.json(
        { error: "Membership must be approved before issuing a certificate" },
        { status: 400 }
      ),
    }
  }

  if (application.paymentStatus !== "verified") {
    return {
      error: NextResponse.json(
        { error: "Payment must be verified before issuing a certificate" },
        { status: 400 }
      ),
    }
  }

  if (!hasFullMemberAccess(application)) {
    return {
      error: NextResponse.json(
        { error: "Cannot issue certificate for expired or inactive membership" },
        { status: 400 }
      ),
    }
  }

  return { application }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    await connectDB()

    const loaded = await loadIssuableMember(id)
    if (loaded.error) return loaded.error
    const application = loaded.application!

    if (application.certificateIssued) {
      return NextResponse.json(
        {
          error: "Certificate has already been issued",
          certificateNumber: application.certificateNumber,
        },
        { status: 400 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const template = await getCertificateTemplate()
    const certificate = applyCertificateTemplate(template, {
      memberName: readText(body.memberName) || application.fullName,
      memberId:
        readText(body.memberId) ||
        application.memberId ||
        application.icPassport,
      membershipType: application.membershipType as RegistrationMembershipType,
    })

    if (!certificate.memberName || !certificate.memberId) {
      return NextResponse.json(
        { error: "Recipient name and member ID are required" },
        { status: 400 }
      )
    }

    const now = new Date()
    const year = now.getFullYear()
    const issuedThisYear = await MembershipApplicationModel.countDocuments({
      certificateIssued: true,
      certificateIssueDate: {
        $gte: new Date(year, 0, 1),
        $lt: new Date(year + 1, 0, 1),
      },
    })

    application.certificateIssued = true
    application.certificateNumber = formatCertificateNumber(
      year,
      issuedThisYear + 1
    )
    application.certificateIssueDate = now
    application.certificateRecipientName = certificate.memberName
    application.certificateMemberId = certificate.memberId
    await application.save()

    await createMemberNotification({
      icPassport: application.icPassport,
      type: "certificate_issued",
      title: "Certificate issued",
      message: `Your PECAMP membership certificate (${application.certificateNumber}) has been issued.`,
      href: "/member/dashboard",
      referenceId: application.certificateNumber,
    })

    return NextResponse.json({
      success: true,
      certificateNumber: application.certificateNumber,
      certificateIssueDate: application.certificateIssueDate,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to issue certificate"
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
    await connectDB()

    const application = await MembershipApplicationModel.findById(id)
    if (!application) {
      return NextResponse.json({ error: "Member not found" }, { status: 404 })
    }
    if (!application.certificateIssued) {
      return NextResponse.json(
        { error: "Issue the certificate before editing it" },
        { status: 400 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const memberName = readText(body.memberName)
    const memberId = readText(body.memberId)
    if (!memberName || !memberId) {
      return NextResponse.json(
        { error: "Recipient name and member ID are required" },
        { status: 400 }
      )
    }

    application.certificateRecipientName = memberName
    application.certificateMemberId = memberId
    await application.save()

    await createMemberNotification({
      icPassport: application.icPassport,
      type: "certificate_issued",
      title: "Certificate updated",
      message: "Your PECAMP membership certificate details have been updated.",
      href: "/member/certificates",
      referenceId: application.certificateNumber,
    })

    return NextResponse.json({
      success: true,
      certificateRecipientName: application.certificateRecipientName,
      certificateMemberId: application.certificateMemberId,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update certificate"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
