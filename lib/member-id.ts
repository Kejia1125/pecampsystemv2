import { MembershipApplicationModel } from "@/lib/models/membership-application"
import type { RegistrationMembershipType } from "@/lib/membership-config"
import { buildCertificateNumber } from "@/lib/certificate-utils"

const MEMBER_ID_PREFIX: Record<RegistrationMembershipType, string> = {
  fellowship: "F",
  lifetime: "L",
  ordinary: "M",
  organisation: "R",
  student: "S",
}

const MEMBER_ID_START = 300

let backfillPromise: Promise<void> | null = null
let memberIdsReady = false

export function normalizeMemberId(value: string) {
  return value.trim().toUpperCase()
}

export function isMemberId(value: string) {
  return /^[FLMRS]\d+$/i.test(value.trim())
}

function prefixFor(type: RegistrationMembershipType) {
  return MEMBER_ID_PREFIX[type] ?? "M"
}

function parseSequence(memberId: string | undefined, prefix: string) {
  if (!memberId) return null
  const match = memberId.trim().toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`))
  if (!match) return null
  const sequence = Number(match[1])
  return Number.isFinite(sequence) ? sequence : null
}

function isDuplicateKeyError(error: unknown) {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: number }).code === 11000
  )
}

async function nextMemberId(type: RegistrationMembershipType) {
  const prefix = prefixFor(type)
  const members = await MembershipApplicationModel.find({
    memberId: { $regex: `^${prefix}\\d+$`, $options: "i" },
  })
    .select("memberId")
    .lean()

  let maxSequence = MEMBER_ID_START - 1
  for (const member of members) {
    const sequence = parseSequence(member.memberId, prefix)
    if (sequence !== null && sequence > maxSequence) {
      maxSequence = sequence
    }
  }

  return `${prefix}${maxSequence + 1}`
}

export async function generateMemberId(type: RegistrationMembershipType) {
  await ensureMemberIds()
  return nextMemberId(type)
}

export async function ensureMemberIds() {
  if (memberIdsReady) return

  if (!backfillPromise) {
    backfillPromise = backfillMissingMemberIds()
      .then(() => syncCertificateIds())
      .then(() => {
        memberIdsReady = true
      })
      .finally(() => {
        backfillPromise = null
      })
  }
  await backfillPromise
}

async function syncCertificateIds() {
  const members = await MembershipApplicationModel.find({
    approvalStatus: "approved",
    memberId: { $exists: true, $nin: [null, ""] },
  })
    .select(
      "_id memberId certificateIssued certificateMemberId certificateNumber certificateIssueDate"
    )
    .lean()

  for (const member of members) {
    const memberId = String(member.memberId).trim().toUpperCase()
    const updates: Record<string, string> = {}
    if (member.certificateMemberId !== memberId) {
      updates.certificateMemberId = memberId
    }
    if (member.certificateIssued) {
      const certificateNumber = buildCertificateNumber(
        memberId,
        member.certificateIssueDate
      )
      if (member.certificateNumber !== certificateNumber) {
        updates.certificateNumber = certificateNumber
      }
    }
    if (Object.keys(updates).length > 0) {
      await MembershipApplicationModel.updateOne({ _id: member._id }, { $set: updates })
    }
  }
}

async function backfillMissingMemberIds() {
  const missing = await MembershipApplicationModel.find({
    approvalStatus: "approved",
    $or: [
      { memberId: { $exists: false } },
      { memberId: null },
      { memberId: "" },
    ],
  })
    .sort({ applicationDate: 1, _id: 1 })
    .select("_id membershipType")
    .lean()

  for (const member of missing) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const memberId = await nextMemberId(member.membershipType)
      try {
        const result = await MembershipApplicationModel.updateOne(
          {
            _id: member._id,
            approvalStatus: "approved",
            $or: [
              { memberId: { $exists: false } },
              { memberId: null },
              { memberId: "" },
            ],
          },
          { $set: { memberId } }
        )
        if (result.matchedCount === 0 || result.modifiedCount > 0) break
      } catch (error) {
        if (!isDuplicateKeyError(error) || attempt === 7) throw error
      }
    }
  }
}

export async function assignMemberIdIfMissing(application: {
  memberId?: string | null
  membershipType: RegistrationMembershipType
}) {
  if (application.memberId?.trim()) {
    return application.memberId.trim().toUpperCase()
  }

  await ensureMemberIds()
  const memberId = await nextMemberId(application.membershipType)
  application.memberId = memberId
  return memberId
}

export async function createApplicationWithMemberId(
  data: Record<string, unknown> & { membershipType: RegistrationMembershipType }
) {
  await ensureMemberIds()

  for (let attempt = 0; attempt < 8; attempt++) {
    const memberId = await nextMemberId(data.membershipType)
    try {
      return await MembershipApplicationModel.create({
        ...data,
        memberId,
      })
    } catch (error) {
      if (!isDuplicateKeyError(error) || attempt === 7) throw error
      const message = error instanceof Error ? error.message : ""
      if (!message.includes("memberId")) throw error
    }
  }

  throw new Error("Failed to assign a member ID")
}
