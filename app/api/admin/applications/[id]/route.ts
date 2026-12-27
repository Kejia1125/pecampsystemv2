import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import { sendApprovalEmail, sendRejectionEmail, trySendEmail } from "@/lib/email"
import { createMemberNotification } from "@/lib/notification-utils"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { assignMemberIdIfMissing } from "@/lib/member-id"
import { getSession } from "@/lib/auth"
import { logSystemActivity, logSystemError } from "@/lib/system-log"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    const body = await request.json()
    const { action, adminRemarks } = body as {
      action: "approve" | "reject"
      adminRemarks?: string
    }

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    if (action === "reject" && !adminRemarks?.trim()) {
      return NextResponse.json(
        { error: "Admin remarks are required when rejecting" },
        { status: 400 }
      )
    }

    await connectDB()

    const application = await MembershipApplicationModel.findById(id)
    if (!application) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 })
    }

    if (application.paymentStatus !== "verified") {
      return NextResponse.json(
        { error: "Payment must be verified before membership approval" },
        { status: 400 }
      )
    }

    if (application.approvalStatus !== "pending") {
      return NextResponse.json(
        { error: "Application has already been reviewed" },
        { status: 400 }
      )
    }

    const now = new Date()

    if (action === "approve") {
      const memberId = await assignMemberIdIfMissing(application)
      application.approvalStatus = "approved"
      application.approvalDate = now
      application.accountActive = true
      application.adminRemarks = adminRemarks?.trim()
      await application.save()
      await trySendEmail(
        () => sendApprovalEmail(application.email, application.fullName, memberId),
        `approval email for ${application.email}`
      )
    } else {
      application.approvalStatus = "rejected"
      application.approvalDate = now
      application.accountActive = false
      application.adminRemarks = adminRemarks!.trim()
      await application.save()
      await trySendEmail(
        () =>
          sendRejectionEmail(
            application.email,
            application.fullName,
            adminRemarks!.trim()
          ),
        `rejection email for ${application.email}`
      )
    }

    await AdminNotificationModel.updateMany(
      { applicationId: application.applicationId },
      { read: true }
    )

    if (action === "approve") {
      await createMemberNotification({
        icPassport: application.icPassport,
        type: "membership_approved",
        title: "Membership approved",
        message: `Congratulations! Your PECAMP membership application has been approved. Your member ID is ${application.memberId}. You can now access all member features.`,
        href: "/member/dashboard",
        referenceId: application.applicationId,
      })
    } else {
      await createMemberNotification({
        icPassport: application.icPassport,
        type: "membership_rejected",
        title: "Membership rejected",
        message: adminRemarks!.trim(),
        href: "/member/profile",
        referenceId: application.applicationId,
      })
    }

    const session = await getSession()
    await logSystemActivity(
      action === "approve" ? "membership_approved" : "membership_rejected",
      `${session?.name ?? "Administrator"} ${action === "approve" ? "approved" : "rejected"} ${application.fullName}`,
      {
        actorName: session?.name,
        actorRole: "admin",
        path: `/api/admin/applications/${id}`,
        method: "PATCH",
      }
    )

    return NextResponse.json({
      success: true,
      applicationId: application.applicationId,
      approvalStatus: application.approvalStatus,
      memberId: application.memberId ?? null,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update application"
    await logSystemError("application_review_error", error, {
      path: "/api/admin/applications",
      method: "PATCH",
      statusCode: 500,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
