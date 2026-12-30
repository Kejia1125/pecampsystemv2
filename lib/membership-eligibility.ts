import { MembershipRenewalModel } from "@/lib/models/membership-renewal"
import type { MembershipApplicationDocument } from "@/lib/models/membership-application"

const YEAR_MS = 365.25 * 24 * 60 * 60 * 1000
const CONTINUOUS_GAP_MS = YEAR_MS * 1.25

export const LIFETIME_REQUIRED_YEARS = 3

export async function getOrdinaryLifetimeEligibility(
  member: Pick<
    MembershipApplicationDocument,
    "membershipType" | "paymentStatus" | "paymentVerifiedDate" | "approvalDate" | "icPassport"
  >
) {
  if (member.membershipType !== "ordinary") {
    return { eligible: false, consecutiveYears: 0 }
  }

  const dates: number[] = []
  const firstPaid =
    member.paymentStatus === "verified"
      ? member.paymentVerifiedDate ?? member.approvalDate
      : null
  if (firstPaid) dates.push(new Date(firstPaid).getTime())

  const renewals = await MembershipRenewalModel.find({
    icPassport: member.icPassport,
    paymentStatus: "verified",
    membershipType: "ordinary",
    upgradeToLifetime: { $ne: true },
  })
    .select("paymentVerifiedDate submittedDate")
    .lean()

  for (const renewal of renewals) {
    const paid = renewal.paymentVerifiedDate ?? renewal.submittedDate
    if (paid) dates.push(new Date(paid).getTime())
  }

  const sorted = dates.filter((value) => Number.isFinite(value)).sort((a, b) => a - b)
  if (sorted.length === 0) return { eligible: false, consecutiveYears: 0 }

  let streak = 1
  let best = 1
  for (let index = 1; index < sorted.length; index += 1) {
    const gap = sorted[index] - sorted[index - 1]
    streak = gap <= CONTINUOUS_GAP_MS ? streak + 1 : 1
    best = Math.max(best, streak)
  }

  return {
    eligible: best >= LIFETIME_REQUIRED_YEARS,
    consecutiveYears: best,
  }
}

export function getMembershipTenure(applicationDate: Date | string) {
  const since = new Date(applicationDate)
  if (Number.isNaN(since.getTime())) {
    return {
      memberSince: null as string | null,
      memberSinceYear: null as number | null,
      consecutiveYears: 0,
    }
  }

  const now = new Date()
  let years = now.getFullYear() - since.getFullYear()
  const anniversary = new Date(
    now.getFullYear(),
    since.getMonth(),
    since.getDate()
  )
  if (now < anniversary) years -= 1

  return {
    memberSince: since.toISOString(),
    memberSinceYear: since.getFullYear(),
    consecutiveYears: Math.max(1, years + 1),
  }
}
