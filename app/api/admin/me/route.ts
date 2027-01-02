import { after, NextResponse } from "next/server"
import {
  createSession,
  hashPassword,
  normalizeIcPassport,
  verifyPassword,
} from "@/lib/auth"
import { getActiveAdmin, serializeAdminUser } from "@/lib/admin-auth"
import { AdminUserModel } from "@/lib/models/admin-user"
import { sendPasswordChangedEmail, trySendEmail } from "@/lib/email"
import { getPasswordPolicyError } from "@/lib/password-policy"

export async function GET() {
  try {
    const result = await getActiveAdmin()
    if (!result) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    return NextResponse.json(serializeAdminUser(result.admin))
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load admin profile"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const result = await getActiveAdmin()
    if (!result) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const admin = result.admin
    const body = await request.json()

    if (body.currentPassword || body.newPassword) {
      const currentPassword = body.currentPassword?.toString() ?? ""
      const newPassword = body.newPassword?.toString() ?? ""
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
      const valid = await verifyPassword(currentPassword, admin.passwordHash)
      if (!valid) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        )
      }
      admin.passwordHash = await hashPassword(newPassword)
      admin.mustSetPassword = false
      after(() =>
        trySendEmail(
          () => sendPasswordChangedEmail(admin.email, admin.name),
          `password changed email for ${admin.email}`
        )
      )
    } else {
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

      const existingEmail = await AdminUserModel.findOne({
        email,
        _id: { $ne: admin._id },
      })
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
          _id: { $ne: admin._id },
        })
        if (existingIc) {
          return NextResponse.json(
            { error: "An administrator with this IC/Passport already exists" },
            { status: 409 }
          )
        }
        admin.icPassport = icPassport
      } else {
        admin.icPassport = undefined
      }

      admin.name = name
      admin.email = email
      admin.position = position
    }

    await admin.save()
    await createSession({
      userId: admin._id.toString(),
      role: "admin",
      icPassport: admin.icPassport || admin.email,
      name: admin.name,
      email: admin.email,
      isSuperAdmin: admin.isSuperAdmin,
    })

    return NextResponse.json(serializeAdminUser(admin))
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update admin profile"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
