import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getSession, normalizeIcPassport, type SessionPayload } from "@/lib/auth"
import {
  isNonExpiringMembership,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { isMembershipActive } from "@/lib/member-profile"
import type { MemberStatus } from "@/lib/types"

export type MemberAccessInput = {
  approvalStatus: string
  membershipType: RegistrationMembershipType | string
  approvalDate?: Date | string | null
  applicationDate?: Date | string | null
  accountActive?: boolean
}

export type MemberAccessState = {
  status: MemberStatus
  hasFullAccess: boolean
  canRenew: boolean
  limitedReason: string | null
}

export function getMemberAccessState(member: MemberAccessInput): MemberAccessState {
  const membershipType = member.membershipType as RegistrationMembershipType
  const approvalDate = member.approvalDate ?? member.applicationDate
  const canRenew =
    member.approvalStatus === "approved" && !isNonExpiringMembership(membershipType)

  if (member.approvalStatus === "rejected") {
    return {
      status: "suspended",
      hasFullAccess: false,
      canRenew: false,
      limitedReason: "This membership application was rejected.",
    }
  }

  if (member.approvalStatus !== "approved") {
    return {
      status: "pending",
      hasFullAccess: false,
      canRenew: false,
      limitedReason: "This membership is still pending approval.",
    }
  }

  if (member.accountActive === false) {
    return {
      status: "inactive",
      hasFullAccess: false,
      canRenew,
      limitedReason:
        "Your membership is inactive. You can renew your membership and view historical records.",
    }
  }

  if (!isMembershipActive(member.approvalStatus, membershipType, approvalDate)) {
    return {
      status: "expired",
      hasFullAccess: false,
      canRenew: true,
      limitedReason:
        "Your membership has expired. You can view the event list, but you cannot register or apply. Renew to restore full access.",
    }
  }

  return {
    status: "active",
    hasFullAccess: true,
    canRenew,
    limitedReason: null,
  }
}

export function hasFullMemberAccess(member: MemberAccessInput) {
  return getMemberAccessState(member).hasFullAccess
}

export async function findMemberBySession(session: SessionPayload) {
  const ic = normalizeIcPassport(session.icPassport)
  return MembershipApplicationModel.findOne({
    $or: [{ icPassport: session.icPassport }, { icPassport: ic }],
  })
}

export async function requireMemberSession() {
  const session = await getSession()
  if (!session || session.role !== "member") {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    }
  }

  await connectDB()
  const member = await findMemberBySession(session)
  if (!member) {
    return {
      error: NextResponse.json({ error: "Member not found" }, { status: 404 }),
    }
  }

  return { session, member, access: getMemberAccessState(member) }
}

export async function requireFullMemberAccess() {
  const result = await requireMemberSession()
  if ("error" in result) return result

  if (!result.access.hasFullAccess) {
    return {
      error: NextResponse.json(
        {
          error:
            result.access.limitedReason ??
            "Your membership has limited access. Renew to restore full member privileges.",
        },
        { status: 403 }
      ),
    }
  }

  return result
}
