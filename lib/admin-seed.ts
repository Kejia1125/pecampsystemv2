import { hashPassword, normalizeIcPassport } from "@/lib/auth"
import { connectDB } from "@/lib/mongodb"
import { AdminUserModel } from "@/lib/models/admin-user"

export function getSuperAdminEmail() {
  return (process.env.SUPER_ADMIN_EMAIL ?? "jirkm@pecamp.org").trim().toLowerCase()
}

let adminAccountsReady = false
let adminAccountsPromise: Promise<void> | null = null

export async function ensureAdminAccounts() {
  if (adminAccountsReady) return

  if (!adminAccountsPromise) {
    adminAccountsPromise = seedAdminAccounts()
      .then(() => {
        adminAccountsReady = true
      })
      .finally(() => {
        adminAccountsPromise = null
      })
  }

  await adminAccountsPromise
}

async function seedAdminAccounts() {
  await connectDB()

  const superEmail = getSuperAdminEmail()
  const superPassword = process.env.SUPER_ADMIN_PASSWORD

  const existingSuper = await AdminUserModel.findOne({ isSuperAdmin: true })
  if (!existingSuper) {
    if (!superPassword) {
      throw new Error("Missing SUPER_ADMIN_PASSWORD environment variable")
    }
    await AdminUserModel.create({
      name: "Super Administrator",
      email: superEmail,
      position: "Super Admin",
      passwordHash: await hashPassword(superPassword),
      isSuperAdmin: true,
      isActive: true,
    })
  } else if (!existingSuper.position) {
    existingSuper.position = "Super Admin"
    await existingSuper.save()
  }

  const adminEmail = (process.env.ADMIN_EMAIL ?? "admin@pecamp.org").trim().toLowerCase()
  const adminIc = (process.env.ADMIN_IC ?? "900101-01-1234").trim()
  const adminPassword = process.env.ADMIN_PASSWORD ?? "admin123"
  const normalizedAdminIc = normalizeIcPassport(adminIc)

  const existingAdmin = await AdminUserModel.findOne({
    isSuperAdmin: false,
    $or: [
      { email: adminEmail },
      { icPassport: adminIc },
      { icPassport: normalizedAdminIc },
    ],
  })

  if (!existingAdmin) {
    await AdminUserModel.create({
      name: "Administrator",
      email: adminEmail,
      icPassport: adminIc,
      position: "Administrator",
      passwordHash: await hashPassword(adminPassword),
      isSuperAdmin: false,
      isActive: true,
    })
  } else if (!existingAdmin.position) {
    existingAdmin.position = "Administrator"
    await existingAdmin.save()
  }

  const adminsWithoutPosition = await AdminUserModel.find({
    $or: [{ position: { $exists: false } }, { position: "" }, { position: null }],
  })

  for (const admin of adminsWithoutPosition) {
    admin.position = admin.isSuperAdmin ? "Super Admin" : "Administrator"
    await admin.save()
  }
}
