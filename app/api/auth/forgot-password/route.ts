import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { AdminUserModel } from "@/lib/models/admin-user"
import { ensureAdminAccounts } from "@/lib/admin-seed"
import { normalizeIcPassport } from "@/lib/auth"
import { ensureMemberIds, normalizeMemberId } from "@/lib/member-id"
import { generateInviteToken, getAppUrl, hashInviteToken } from "@/lib/invite"
import { RESET_EXPIRY_MS } from "@/lib/password-reset"
import { isEmailConfigured, sendPasswordResetEmail } from "@/lib/email"

const GENERIC_SUCCESS =
  "If an account matches those details, a password reset email has been sent."

type ResetTarget = {
  email: string
  fullName: string
  accountLabel: string
  saveToken: (tokenHash: string, expiresAt: Date) => Promise<void>
  clearToken: () => Promise<void>
}

async function findMemberTargets(identifier: string): Promise<ResetTarget[]> {
  await ensureMemberIds()

  const normalizedIc = normalizeIcPassport(identifier)
  const normalizedMemberId = normalizeMemberId(identifier)
  const isEmail = identifier.includes("@")

  const members = await MembershipApplicationModel.find(
    isEmail
      ? { email: identifier.toLowerCase() }
      : {
          $or: [
            { icPassport: identifier },
            { icPassport: normalizedIc },
            { memberId: normalizedMemberId },
            { email: identifier.toLowerCase() },
          ],
        }
  )

  return members
    .filter((member) => Boolean(member.email))
    .map((member) => ({
      email: member.email,
      fullName: member.fullName,
      accountLabel: member.memberId
        ? `${member.fullName} (${member.memberId})`
        : member.fullName,
      saveToken: async (tokenHash, expiresAt) => {
        member.resetTokenHash = tokenHash
        member.resetExpiresAt = expiresAt
        await member.save()
      },
      clearToken: async () => {
        await MembershipApplicationModel.updateOne(
          { _id: member._id },
          { $unset: { resetTokenHash: 1, resetExpiresAt: 1 } }
        )
      },
    }))
}

async function findAdminTarget(identifier: string): Promise<ResetTarget | null> {
  await ensureAdminAccounts()

  const isEmail = identifier.includes("@")
  const admin = await AdminUserModel.findOne(
    isEmail
      ? { email: identifier.toLowerCase() }
      : {
          $or: [
            { icPassport: identifier },
            { icPassport: normalizeIcPassport(identifier) },
            { email: identifier.toLowerCase() },
          ],
        }
  )

  if (!admin || !admin.isActive || !admin.email) return null

  return {
    email: admin.email,
    fullName: admin.name,
    accountLabel: admin.email,
    saveToken: async (tokenHash, expiresAt) => {
      admin.resetTokenHash = tokenHash
      admin.resetExpiresAt = expiresAt
      await admin.save()
    },
    clearToken: async () => {
      await AdminUserModel.updateOne(
        { _id: admin._id },
        { $unset: { resetTokenHash: 1, resetExpiresAt: 1 } }
      )
    },
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const identifier = body.identifier?.toString().trim() ?? ""
    const role = body.role?.toString() ?? ""

    if (!identifier) {
      return NextResponse.json(
        { error: "Enter your member ID, IC/Passport Number, or email" },
        { status: 400 }
      )
    }

    if (role !== "member" && role !== "admin") {
      return NextResponse.json(
        { error: "Please select whether you are a member or administrator" },
        { status: 400 }
      )
    }

    if (!isEmailConfigured()) {
      return NextResponse.json(
        {
          error:
            "Email is not configured. Set SMTP_USER and SMTP_PASS in .env.local.",
        },
        { status: 503 }
      )
    }

    await connectDB()

    const targets =
      role === "admin"
        ? [await findAdminTarget(identifier)].filter(
            (target): target is ResetTarget => Boolean(target)
          )
        : await findMemberTargets(identifier)

    if (targets.length === 0) {
      return NextResponse.json({ success: true, message: GENERIC_SUCCESS })
    }

    const appUrl = getAppUrl(request)
    const expiresAt = new Date(Date.now() + RESET_EXPIRY_MS)

    for (const target of targets) {
      const token = generateInviteToken()
      await target.saveToken(hashInviteToken(token), expiresAt)
      const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`
      try {
        await sendPasswordResetEmail({
          to: target.email,
          fullName: target.fullName,
          resetUrl,
          accountLabel: targets.length > 1 ? target.accountLabel : undefined,
        })
      } catch (error) {
        await target.clearToken()
        throw error
      }
    }

    return NextResponse.json({ success: true, message: GENERIC_SUCCESS })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to send password reset email"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
