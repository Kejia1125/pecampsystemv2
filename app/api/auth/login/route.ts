import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { AdminUserModel } from "@/lib/models/admin-user"
import { ensureAdminAccounts } from "@/lib/admin-seed"
import {
  createSession,
  verifyPassword,
  normalizeIcPassport,
} from "@/lib/auth"
import { ensureMemberIds, normalizeMemberId } from "@/lib/member-id"
import { logAuthEvent, logSystemError } from "@/lib/system-log"
import { logger } from "@/lib/logger"
import { withApiActivityLog } from "@/lib/api-activity-log"

async function login(request: Request) {
  try {
    const body = await request.json()
    const { icPassport, password, role } = body

    if (!icPassport || !password || !role) {
      return NextResponse.json(
        { error: "Member ID, IC/Passport or email, password, and role are required" },
        { status: 400 }
      )
    }

    const identifier = icPassport.trim()

    if (role === "admin") {
      await ensureAdminAccounts()

      const isEmailLogin = identifier.includes("@")
      const admin = await AdminUserModel.findOne(
        isEmailLogin
          ? { email: identifier.toLowerCase() }
          : {
              $or: [
                { icPassport: identifier },
                { icPassport: normalizeIcPassport(identifier) },
                { email: identifier.toLowerCase() },
              ],
            }
      )

      if (!admin) {
        await logAuthEvent("login_failed", "Invalid admin credentials", {
          actorRole: "admin",
          path: "/api/auth/login",
          method: "POST",
          level: "warning",
        })
        return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 })
      }

      if (admin.mustSetPassword) {
        return NextResponse.json(
          {
            error:
              "Please use the invitation email to set your password before logging in.",
          },
          { status: 403 }
        )
      }

      const validPassword = await verifyPassword(password, admin.passwordHash)
      if (!validPassword) {
        await logAuthEvent("login_failed", "Invalid admin credentials", {
          actorName: admin.name,
          actorRole: "admin",
          path: "/api/auth/login",
          method: "POST",
          level: "warning",
        })
        return NextResponse.json({ error: "Invalid admin credentials" }, { status: 401 })
      }

      if (!admin.isActive) {
        return NextResponse.json(
          { error: "This administrator account is deactivated. Please contact the super admin." },
          { status: 403 }
        )
      }

      await createSession({
        userId: admin._id.toString(),
        role: "admin",
        icPassport: admin.icPassport || admin.email,
        name: admin.name,
        email: admin.email,
        isSuperAdmin: admin.isSuperAdmin,
      })

      await logAuthEvent("login_success", `${admin.name} logged in as administrator`, {
        actorName: admin.name,
        actorRole: "admin",
        path: "/api/auth/login",
        method: "POST",
      })

      logger.info(
        { path: "/api/auth/login", method: "POST", role: "admin" },
        "Administrator login succeeded"
      )

      return NextResponse.json({ success: true, redirectUrl: "/admin/dashboard" })
    }

    await connectDB()
    await ensureMemberIds()

    const normalizedIc = normalizeIcPassport(identifier)
    const normalizedMemberId = normalizeMemberId(identifier)
    const isEmailLogin = identifier.includes("@")

    const application = await MembershipApplicationModel.findOne(
      isEmailLogin
        ? { email: identifier.toLowerCase() }
        : {
            $or: [
              { icPassport: identifier },
              { icPassport: normalizedIc },
              { memberId: normalizedMemberId },
              { email: identifier.toLowerCase() },
            ],
          }
    ).sort({ applicationDate: -1 })

    if (!application) {
      return NextResponse.json(
        {
          error: isEmailLogin
            ? "Account not found for this email"
            : "Account not found for this member ID, IC/Passport, or email",
        },
        { status: 401 }
      )
    }

    if (application.mustSetPassword) {
      return NextResponse.json(
        {
          error:
            "Please use the invitation email to set your password before logging in.",
        },
        { status: 403 }
      )
    }

    const validPassword = await verifyPassword(password, application.passwordHash)
    if (!validPassword) {
      await logAuthEvent("login_failed", "Invalid member credentials", {
        actorName: application.fullName,
        actorRole: "member",
        path: "/api/auth/login",
        method: "POST",
        level: "warning",
      })
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }

    if (application.paymentStatus === "rejected") {
      return NextResponse.json(
        {
          error: `Your payment was rejected. ${application.paymentRejectionReason ? `Reason: ${application.paymentRejectionReason}` : "Please contact the administrator."}`,
        },
        { status: 403 }
      )
    }

    if (
      application.paymentStatus === "pending" ||
      application.paymentStatus === "pending_verification"
    ) {
      return NextResponse.json(
        {
          error:
            "Your payment is pending verification. You will be notified via email once your payment has been verified.",
        },
        { status: 403 }
      )
    }

    if (application.paymentStatus !== "verified") {
      return NextResponse.json(
        { error: "Payment verification is required before accessing the Member Portal." },
        { status: 403 }
      )
    }

    if (application.approvalStatus === "pending") {
      return NextResponse.json(
        {
          error:
            "Your application is pending administrative approval. You will be notified via email once reviewed.",
        },
        { status: 403 }
      )
    }

    if (application.approvalStatus === "rejected") {
      return NextResponse.json(
        {
          error: "Your application is rejected, reapply or contact admin?",
        },
        { status: 403 }
      )
    }

    await createSession({
      userId: application._id.toString(),
      role: "member",
      icPassport: application.icPassport,
      name: application.fullName,
    })

    await logAuthEvent("login_success", `${application.fullName} logged in as member`, {
      actorName: application.fullName,
      actorRole: "member",
      path: "/api/auth/login",
      method: "POST",
    })

    logger.info(
      { path: "/api/auth/login", method: "POST", role: "member" },
      "Member login succeeded"
    )

    return NextResponse.json({ success: true, redirectUrl: "/member/dashboard" })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Login failed"
    logger.error(
      {
        err: error,
        stack: error instanceof Error ? error.stack : undefined,
        path: "/api/auth/login",
        method: "POST",
        statusCode: 500,
      },
      "Login failed"
    )
    await logSystemError("login_error", error, {
      path: "/api/auth/login",
      method: "POST",
      statusCode: 500,
    })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export const POST = withApiActivityLog(login)
