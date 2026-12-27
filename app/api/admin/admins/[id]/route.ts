import { NextResponse } from "next/server"
import { normalizeIcPassport } from "@/lib/auth"
import {
  denyUnlessSuperAdmin,
  getActiveSuperAdmin,
  serializeAdminUser,
} from "@/lib/admin-auth"
import { AdminUserModel } from "@/lib/models/admin-user"

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const denied = await denyUnlessSuperAdmin()
    if (denied) return denied

    const current = await getActiveSuperAdmin()
    if (!current) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await context.params
    const admin = await AdminUserModel.findById(id)
    if (!admin) {
      return NextResponse.json({ error: "Administrator not found" }, { status: 404 })
    }

    const body = await request.json()
    const name = body.name?.toString().trim()
    const email = body.email?.toString().trim().toLowerCase()
    const icPassport =
      body.icPassport === undefined ? undefined : body.icPassport?.toString().trim()
    const position =
      body.position === undefined ? undefined : body.position?.toString().trim()
    const isActive = typeof body.isActive === "boolean" ? body.isActive : undefined

    if (body.password) {
      return NextResponse.json(
        { error: "Administrators must set their own password from the invitation link" },
        { status: 400 }
      )
    }

    if (admin.isSuperAdmin && isActive === false) {
      return NextResponse.json(
        { error: "The super admin account cannot be deactivated" },
        { status: 400 }
      )
    }

    if (admin._id.toString() === current.admin._id.toString() && isActive === false) {
      return NextResponse.json(
        { error: "You cannot deactivate your own account" },
        { status: 400 }
      )
    }

    if (name) admin.name = name

    if (position !== undefined) {
      if (!position) {
        return NextResponse.json({ error: "Position is required" }, { status: 400 })
      }
      admin.position = position
    }

    if (email) {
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
      admin.email = email
    }

    if (icPassport !== undefined) {
      if (icPassport) {
        const existingIc = await AdminUserModel.findOne({
          _id: { $ne: admin._id },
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
        admin.icPassport = icPassport
      } else if (!admin.isSuperAdmin) {
        admin.icPassport = undefined
      }
    }

    if (typeof isActive === "boolean") {
      admin.isActive = isActive
    }

    await admin.save()
    return NextResponse.json({ admin: serializeAdminUser(admin) })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to update administrator"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
