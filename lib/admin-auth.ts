import { NextResponse } from "next/server"
import mongoose from "mongoose"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import { ensureAdminAccounts } from "@/lib/admin-seed"
import { AdminUserModel, type AdminUserDocument } from "@/lib/models/admin-user"

export async function getActiveAdmin() {
  const session = await getSession()
  if (!session || session.role !== "admin") return null

  await ensureAdminAccounts()

  let admin: (AdminUserDocument & { _id: mongoose.Types.ObjectId }) | null = null

  if (mongoose.isValidObjectId(session.userId)) {
    admin = await AdminUserModel.findById(session.userId)
  }

  if (!admin && session.icPassport) {
    const identifier = session.icPassport.trim()
    admin = identifier.includes("@")
      ? await AdminUserModel.findOne({ email: identifier.toLowerCase() })
      : await AdminUserModel.findOne({
          $or: [
            { icPassport: identifier },
            { icPassport: normalizeIcPassport(identifier) },
          ],
        })
  }

  if (!admin || !admin.isActive) return null
  return { session, admin }
}

export async function denyUnlessAdmin() {
  const result = await getActiveAdmin()
  if (!result) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return null
}

export async function getActiveSuperAdmin() {
  const result = await getActiveAdmin()
  if (!result?.admin.isSuperAdmin) return null
  return result
}

export async function denyUnlessSuperAdmin() {
  const admin = await getActiveAdmin()
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  if (!admin.admin.isSuperAdmin) {
    return NextResponse.json(
      { error: "Only the super admin can manage administrator accounts" },
      { status: 403 }
    )
  }
  return null
}

export function serializeAdminUser(admin: {
  _id: { toString(): string }
  name: string
  email: string
  icPassport?: string
  position?: string
  mustSetPassword?: boolean
  isSuperAdmin: boolean
  isActive: boolean
}) {
  return {
    id: admin._id.toString(),
    name: admin.name,
    email: admin.email,
    icPassport: admin.icPassport ?? "",
    position: admin.position ?? "",
    mustSetPassword: Boolean(admin.mustSetPassword),
    isSuperAdmin: admin.isSuperAdmin,
    isActive: admin.isActive,
    roleLabel: admin.isSuperAdmin ? "Super Admin" : "Administrator",
  }
}
