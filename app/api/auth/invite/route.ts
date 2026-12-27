import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { AdminUserModel } from "@/lib/models/admin-user"
import { createSession, hashPassword } from "@/lib/auth"
import { hashInviteToken } from "@/lib/invite"
import { getPasswordPolicyError } from "@/lib/password-policy"

async function findMemberInvite(token: string) {
  return MembershipApplicationModel.findOne({
    inviteTokenHash: hashInviteToken(token),
  })
}

async function findAdminInvite(token: string) {
  return AdminUserModel.findOne({
    inviteTokenHash: hashInviteToken(token),
  })
}

function inviteExpired(expiresAt?: Date) {
  return Boolean(expiresAt && expiresAt.getTime() < Date.now())
}

export async function GET(request: Request) {
  try {
    const token = new URL(request.url).searchParams.get("token")?.trim() ?? ""
    if (!token) {
      return NextResponse.json({ error: "Invitation token is required" }, { status: 400 })
    }

    await connectDB()

    const admin = await findAdminInvite(token)
    if (admin) {
      if (!admin.mustSetPassword) {
        return NextResponse.json(
          { error: "Password has already been set. Please log in." },
          { status: 409 }
        )
      }

      if (inviteExpired(admin.inviteExpiresAt)) {
        return NextResponse.json(
          { error: "This invitation has expired. Please contact the super admin." },
          { status: 410 }
        )
      }

      return NextResponse.json({
        fullName: admin.name,
        email: admin.email,
        icPassport: admin.icPassport ?? "",
        position: admin.position,
        accountType: "admin",
      })
    }

    const application = await findMemberInvite(token)
    if (!application) {
      return NextResponse.json(
        { error: "This invitation is invalid or has already been used" },
        { status: 404 }
      )
    }

    if (!application.mustSetPassword) {
      return NextResponse.json(
        { error: "Password has already been set. Please log in." },
        { status: 409 }
      )
    }

    if (inviteExpired(application.inviteExpiresAt)) {
      return NextResponse.json(
        { error: "This invitation has expired. Please contact the administrator." },
        { status: 410 }
      )
    }

    return NextResponse.json({
      fullName: application.fullName,
      email: application.email,
      icPassport: application.icPassport,
      memberId: application.memberId ?? null,
      membershipType: application.membershipType,
      accountType: "member",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load invitation"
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
      return NextResponse.json({ error: "Invitation token is required" }, { status: 400 })
    }

    const passwordError = getPasswordPolicyError(password)
    if (passwordError) {
      return NextResponse.json({ error: passwordError }, { status: 400 })
    }

    if (password !== confirmPassword) {
      return NextResponse.json({ error: "Passwords do not match" }, { status: 400 })
    }

    await connectDB()

    const admin = await findAdminInvite(token)
    if (admin) {
      if (!admin.mustSetPassword) {
        return NextResponse.json(
          { error: "Password has already been set. Please log in." },
          { status: 409 }
        )
      }

      if (inviteExpired(admin.inviteExpiresAt)) {
        return NextResponse.json(
          { error: "This invitation has expired. Please contact the super admin." },
          { status: 410 }
        )
      }

      if (!admin.isActive) {
        return NextResponse.json(
          { error: "This administrator account is deactivated. Please contact the super admin." },
          { status: 403 }
        )
      }

      admin.passwordHash = await hashPassword(password)
      admin.mustSetPassword = false
      await admin.save()
      await AdminUserModel.updateOne(
        { _id: admin._id },
        { $unset: { inviteTokenHash: 1, inviteExpiresAt: 1 } }
      )

      await createSession({
        userId: admin._id.toString(),
        role: "admin",
        icPassport: admin.icPassport || admin.email,
        name: admin.name,
        email: admin.email,
        isSuperAdmin: admin.isSuperAdmin,
      })

      return NextResponse.json({
        success: true,
        redirectUrl: "/admin/dashboard",
      })
    }

    const application = await findMemberInvite(token)
    if (!application) {
      return NextResponse.json(
        { error: "This invitation is invalid or has already been used" },
        { status: 404 }
      )
    }

    if (!application.mustSetPassword) {
      return NextResponse.json(
        { error: "Password has already been set. Please log in." },
        { status: 409 }
      )
    }

    if (inviteExpired(application.inviteExpiresAt)) {
      return NextResponse.json(
        { error: "This invitation has expired. Please contact the administrator." },
        { status: 410 }
      )
    }

    application.passwordHash = await hashPassword(password)
    application.mustSetPassword = false
    await application.save()
    await MembershipApplicationModel.updateOne(
      { _id: application._id },
      { $unset: { inviteTokenHash: 1, inviteExpiresAt: 1 } }
    )

    await createSession({
      userId: application._id.toString(),
      role: "member",
      icPassport: application.icPassport,
      name: application.fullName,
    })

    return NextResponse.json({
      success: true,
      redirectUrl: "/member/dashboard",
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to set password"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
