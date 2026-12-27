import mongoose from "mongoose"
import { normalizeIcPassport } from "@/lib/auth"
import { MembershipApplicationModel } from "@/lib/models/membership-application"

export const EXISTING_ACCOUNT_MESSAGE = "This account already exists"

const ACTIVE_ACCOUNT_FILTER = {
  approvalStatus: { $ne: "rejected" },
  paymentStatus: { $ne: "rejected" },
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function excludeIdQuery(excludeId?: string) {
  if (!excludeId || !mongoose.Types.ObjectId.isValid(excludeId)) {
    return {}
  }
  return { _id: { $ne: new mongoose.Types.ObjectId(excludeId) } }
}

export async function findExistingMemberByIc(
  icPassport: string,
  excludeId?: string
) {
  const trimmed = icPassport.trim()
  if (!trimmed) return null

  const normalizedIc = normalizeIcPassport(trimmed)
  const icValues = [...new Set([trimmed, normalizedIc].filter(Boolean))]

  return MembershipApplicationModel.findOne({
    ...excludeIdQuery(excludeId),
    ...ACTIVE_ACCOUNT_FILTER,
    icPassport: { $in: icValues },
  })
}

export async function findExistingMemberByEmail(
  email: string,
  excludeId?: string
) {
  const normalizedEmail = email.trim().toLowerCase()
  if (!normalizedEmail) return null

  return MembershipApplicationModel.findOne({
    ...excludeIdQuery(excludeId),
    ...ACTIVE_ACCOUNT_FILTER,
    email: { $regex: `^${escapeRegex(normalizedEmail)}$`, $options: "i" },
  })
}

export async function getExistingAccountConflict(options: {
  icPassport?: string
  email?: string
  excludeId?: string
}) {
  const [existingIc, existingEmail] = await Promise.all([
    options.icPassport
      ? findExistingMemberByIc(options.icPassport, options.excludeId)
      : Promise.resolve(null),
    options.email
      ? findExistingMemberByEmail(options.email, options.excludeId)
      : Promise.resolve(null),
  ])

  if (!existingIc && !existingEmail) {
    return null
  }

  const fields: { icPassport?: string; email?: string } = {}
  if (existingIc) fields.icPassport = EXISTING_ACCOUNT_MESSAGE
  if (existingEmail) fields.email = EXISTING_ACCOUNT_MESSAGE

  return {
    error: EXISTING_ACCOUNT_MESSAGE,
    fields,
  }
}

export async function findExistingMemberAccount(options: {
  icPassport?: string
  email?: string
  excludeId?: string
}) {
  const icPassport = options.icPassport?.trim() ?? ""
  const email = options.email?.trim().toLowerCase() ?? ""
  const conditions: Record<string, unknown>[] = []

  if (icPassport) {
    const normalizedIc = normalizeIcPassport(icPassport)
    conditions.push({ icPassport })
    if (normalizedIc && normalizedIc !== icPassport) {
      conditions.push({ icPassport: normalizedIc })
    }
  }

  if (email) {
    conditions.push({
      email: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
    })
  }

  if (conditions.length === 0) {
    return null
  }

  const query: Record<string, unknown> = {
    $or: conditions,
    ...ACTIVE_ACCOUNT_FILTER,
  }
  if (options.excludeId) {
    query._id = { $ne: options.excludeId }
  }

  return MembershipApplicationModel.findOne(query)
}

export async function releaseRejectedAccounts(options: {
  icPassport?: string
  email?: string
}) {
  const icPassport = options.icPassport?.trim() ?? ""
  const email = options.email?.trim().toLowerCase() ?? ""
  const conditions: Record<string, unknown>[] = []

  if (icPassport) {
    const normalizedIc = normalizeIcPassport(icPassport)
    conditions.push({ icPassport })
    if (normalizedIc && normalizedIc !== icPassport) {
      conditions.push({ icPassport: normalizedIc })
    }
  }

  if (email) {
    conditions.push({
      email: { $regex: `^${escapeRegex(email)}$`, $options: "i" },
    })
  }

  if (conditions.length === 0) {
    return
  }

  await MembershipApplicationModel.deleteMany({
    $and: [
      { $or: conditions },
      {
        $or: [
          { approvalStatus: "rejected" },
          { paymentStatus: "rejected" },
        ],
      },
    ],
  })
}

export function getExistingAccountFields(options: {
  icPassport?: string
  email?: string
  existingIcPassport?: string
  existingEmail?: string
}) {
  const fields: { icPassport?: string; email?: string } = {}
  const submittedIc = options.icPassport?.trim() ?? ""
  const submittedEmail = options.email?.trim().toLowerCase() ?? ""
  const existingIc = options.existingIcPassport?.trim() ?? ""
  const existingEmail = options.existingEmail?.trim().toLowerCase() ?? ""

  if (
    submittedIc &&
    existingIc &&
    (submittedIc === existingIc ||
      normalizeIcPassport(submittedIc) === normalizeIcPassport(existingIc))
  ) {
    fields.icPassport = EXISTING_ACCOUNT_MESSAGE
  }

  if (submittedEmail && existingEmail && submittedEmail === existingEmail) {
    fields.email = EXISTING_ACCOUNT_MESSAGE
  }

  if (!fields.icPassport && !fields.email) {
    if (submittedIc) fields.icPassport = EXISTING_ACCOUNT_MESSAGE
    if (submittedEmail) fields.email = EXISTING_ACCOUNT_MESSAGE
  }

  return fields
}
