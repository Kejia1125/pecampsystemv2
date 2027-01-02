import { after, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { AdminUserModel } from "@/lib/models/admin-user"
import { hashPassword } from "@/lib/auth"
import { hashInviteToken } from "@/lib/invite"
import { resetExpired } from "@/lib/password-reset"
import { sendPasswordChangedEmail, trySendEmail } from "@/lib/email"
import { getPasswordPolicyError } from "@/lib/password-policy"

async function findAdminReset(token: string) {
  return AdminUserModel.findOne({
    resetTokenHash: hashInviteToken(token),
  })
}

async function findMemberReset(token: string) {
  return MembershipApplicationModel.findOne({
    resetTokenHash: hashInviteToken(token),
  })
}

export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get("token")?.trim() ?? ""
    if (!token) {
      return NextResponse.json({ error: "Reset token is required" }, { status: 400 })
    }

    await connectDB()

    const admin = await findAdminReset(token)
    if (admin) {
      if (resetExpired(admin.resetExpiresAt)) {
        return NextResponse.json(
          { error: "This reset link has expired. Please request a new one." },
          { status: 410 }
        )
      }

      return NextResponse.json({
        fullName: admin.name,
        email: admin.email,
        accountType: "admin",
      })
    }

    const member = await findMemberReset(token)
    if (!member) {
      return NextResponse.json(
        { error: "This reset link is invalid or has already been used" },
        { status: 404 }
      )
    }

    if (resetExpired(member.resetExpiresAt)) {
      return NextResponse.json(
        { error: "This reset link has expired. Please request a new one." },
        { status: 410 }
      )
    }

    return NextResponse.json({
      fullName: member.fullName,
      email: member.email,
      memberId: member.memberId ?? null,
      accountType: "member",
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load password reset"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const token = body.token?.toString() ?? ""
    const password = body.password?.toString() ?? ""
    const confirmPassword = body.confirmPassword?.toString() ?? ""

    if (!token) {
      return NextResponse.json({ error: "Reset token is required" }, { status: 400 })
    }

    const passwordError = getPasswordPolicyError(password)
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 })
    }

    if (password !== confirmPassword) {
      return NextResponse.json({ error: "Passwords do not match" }, { status: 400 })
    }

    await connectDB()

    const admin = await findAdminReset(token)
    if (admin) {
      if (resetExpired(admin.resetExpiresAt)) {
        return NextResponse.json(
          { error: "This reset link has expired. Please request a new one." },
          { status: 410 }
        )
      }

      if (!admin.isActive) {
        return NextResponse.json(
          {
            error:
              "This administrator account is deactivated. Please contact the super admin.",
          },
          { status: 403 }
        )
      }

      admin.passwordHash = await hashPassword(password)
      admin.mustSetPassword = false
      await admin.save()
      await AdminUserModel.updateOne(
        { _id: admin._id },
        { $unset: { resetTokenHash: 1, resetExpiresAt: 1, inviteTokenHash: 1, inviteExpiresAt: 1 } }
      )

      after(() =>
        trySendEmail(
          () => sendPasswordChangedEmail(admin.email, admin.name),
          `password changed email for ${admin.email}`
        )
      )

      return NextResponse.json({
        success: true,
        redirectUrl: "/login",
      })
    }

    const member = await findMemberReset(token)
    if (!member) {
      return NextResponse.json(
        { error: "This reset link is invalid or has already been used" },
        { status: 404 }
      )
    }

    if (resetExpired(member.resetExpiresAt)) {
      return NextResponse.json(
        { error: "This reset link has expired. Please request a new one." },
        { status: 410 }
      )
    }

    member.passwordHash = await hashPassword(password)
    member.mustSetPassword = false
    await member.save()
    await MembershipApplicationModel.updateOne(
      { _id: member._id },
      { $unset: { resetTokenHash: 1, resetExpiresAt: 1, inviteTokenHash: 1, inviteExpiresAt: 1 } }
    )

    after(() =>
      trySendEmail(
        () => sendPasswordChangedEmail(member.email, member.fullName),
        `password changed email for ${member.email}`
      )
    )

    return NextResponse.json({
      success: true,
      redirectUrl: "/login",
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reset password"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
