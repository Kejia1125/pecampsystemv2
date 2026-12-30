import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { normalizeIcPassport } from "@/lib/auth"

export type MemberSearchProfile = {
  name: string
  icPassport: string
  memberId: string | null
  applicationId: string
  certificateNumber: string | null
  institution: string
  email: string
  phone: string
}

export async function getMemberSearchIndex() {
  const members = await MembershipApplicationModel.find()
    .select("fullName icPassport memberId applicationId certificateNumber company email phone")
    .lean()

  const byIc = new Map<string, MemberSearchProfile>()

  for (const member of members) {
    const profile: MemberSearchProfile = {
      name: member.fullName,
      icPassport: member.icPassport,
      memberId: member.memberId ?? null,
      applicationId: member.applicationId,
      certificateNumber: member.certificateNumber ?? null,
      institution: member.company ?? "",
      email: member.email ?? "",
      phone: member.phone ?? "",
    }
    byIc.set(member.icPassport, profile)
    byIc.set(normalizeIcPassport(member.icPassport), profile)
  }

  return byIc
}

export function lookupMemberSearchProfile(
  index: Map<string, MemberSearchProfile>,
  icPassport?: string | null
) {
  if (!icPassport) return undefined
  return index.get(icPassport) ?? index.get(normalizeIcPassport(icPassport))
}
