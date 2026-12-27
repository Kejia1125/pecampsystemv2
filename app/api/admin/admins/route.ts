import { NextResponse } from "next/server"
import { hashPassword, normalizeIcPassport } from "@/lib/auth"
import {
  denyUnlessSuperAdmin,
  getActiveSuperAdmin,
  serializeAdminUser,
} from "@/lib/admin-auth"
import { AdminUserModel } from "@/lib/models/admin-user"
import { sendAdminInviteEmail } from "@/lib/email"
import {
  generateInviteToken,
  getAppUrl,
  hashInviteToken,
  INVITE_EXPIRY_MS,
} from "@/lib/invite"

export async function GET() {
  try {
    const denied = await denyUnlessSuperAdmin()
    if (denied) return denied

    const admins = await AdminUserModel.find().sort({ isSuperAdmin: -1, createdAt: 1 }).lean()
    return NextResponse.json({
      admins: admins.map((admin) => serializeAdminUser(admin)),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load administrators"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessSuperAdmin()
    if (denied) return denied

    const current = await getActiveSuperAdmin()
    if (!current) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    const name = body.name?.toString().trim() ?? ""
    const email = body.email?.toString().trim().toLowerCase() ?? ""
    const icPassport = body.icPassport?.toString().trim() ?? ""
    const position = body.position?.toString().trim() ?? ""

    if (!name || !email || !position) {
      return NextResponse.json(
        { error: "Name, email, and position are required" },
        { status: 400 }
      )
    }

    if (!email.includes("@")) {
      return NextResponse.json({ error: "Please enter a valid email" }, { status: 400 })
    }

    const existingEmail = await AdminUserModel.findOne({ email })
    if (existingEmail) {
      return NextResponse.json(
        { error: "An administrator with this email already exists" },
        { status: 409 }
      )
    }

    if (icPassport) {
      const existingIc = await AdminUserModel.findOne({
        $or: [
          { icPassport },
          { icPassport: normalizeIcPassport(icPassport) },
        ],
      })
      if (existingIc) {
        return NextResponse.json(
          { error: "An administrator with this IC/Passport already exists" },
          { status: 409 }
        )
      }
    }

    const inviteToken = generateInviteToken()
    const admin = await AdminUserModel.create({
      name,
      email,
      icPassport: icPassport || undefined,
      position,
      passwordHash: await hashPassword(generateInviteToken()),
      mustSetPassword: true,
      inviteTokenHash: hashInviteToken(inviteToken),
      inviteExpiresAt: new Date(Date.now() + INVITE_EXPIRY_MS),
      isSuperAdmin: false,
      isActive: true,
    })

    const inviteUrl = `${getAppUrl(request)}/invite/set-password?token=${inviteToken}`

    try {
      await sendAdminInviteEmail({
        to: email,
        fullName: name,
        position,
        inviteUrl,
      })
    } catch (emailError) {
      const emailMessage =
        emailError instanceof Error
          ? emailError.message
          : "Failed to send invitation email"
      return NextResponse.json(
        {
          error: `Administrator was added, but the invitation email could not be sent. ${emailMessage}`,
          admin: serializeAdminUser(admin),
          inviteUrl,
          email,
        },
        { status: 502 }
      )
    }

    return NextResponse.json(
      {
        admin: serializeAdminUser(admin),
        inviteUrl,
        email,
      },
      { status: 201 }
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create administrator"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
