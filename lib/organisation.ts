import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { OrganisationModel } from "@/lib/models/organisation"
import { OrganisationReviewModel } from "@/lib/models/organisation-review"
import { AdminNotificationModel } from "@/lib/models/admin-notification"
import { notifyAdminPendingOrganisationReview, trySendEmail } from "@/lib/email"

let seedPromise: Promise<void> | null = null
let organisationsReady = false

export function normalizeOrganisationName(value: string) {
  return value.trim().replace(/\s+/g, " ")
}

export function organisationKey(value: string) {
  return normalizeOrganisationName(value).toLowerCase()
}

export async function ensureOrganisations() {
  if (organisationsReady) return

  if (!seedPromise) {
    seedPromise = seedOrganisationsFromMembers()
      .then(() => {
        organisationsReady = true
      })
      .finally(() => {
        seedPromise = null
      })
  }
  await seedPromise
}

async function seedOrganisationsFromMembers() {
  const existingCount = await OrganisationModel.countDocuments()
  if (existingCount > 0) return

  const companies = await MembershipApplicationModel.distinct("company")
  for (const company of companies) {
    const name = normalizeOrganisationName(String(company ?? ""))
    if (!name) continue
    await OrganisationModel.updateOne(
      { normalizedName: organisationKey(name) },
      { $setOnInsert: { name, normalizedName: organisationKey(name) } },
      { upsert: true }
    )
  }
}

export async function listApprovedOrganisations() {
  await ensureOrganisations()
  const organisations = await OrganisationModel.find()
    .sort({ name: 1 })
    .lean()
  return organisations.map((organisation) => organisation.name)
}

export async function findApprovedOrganisation(value: string) {
  const name = normalizeOrganisationName(value)
  if (!name) return null
  await ensureOrganisations()
  return OrganisationModel.findOne({ normalizedName: organisationKey(name) })
}

export async function addApprovedOrganisation(value: string) {
  const name = normalizeOrganisationName(value)
  if (!name) {
    throw new Error("Organisation name is required")
  }

  await ensureOrganisations()
  const existing = await OrganisationModel.findOne({
    normalizedName: organisationKey(name),
  })
  if (existing) return existing

  return OrganisationModel.create({
    name,
    normalizedName: organisationKey(name),
  })
}

export async function removeApprovedOrganisation(value: string) {
  const name = normalizeOrganisationName(value)
  if (!name) {
    throw new Error("Organisation name is required")
  }

  await ensureOrganisations()
  const deleted = await OrganisationModel.findOneAndDelete({
    normalizedName: organisationKey(name),
  })
  if (!deleted) {
    throw new Error("Organisation not found")
  }
  return deleted
}

export async function resolveOrganisationName(value: string) {
  const name = normalizeOrganisationName(value)
  if (!name) {
    throw new Error("Organisation is required")
  }

  const approved = await findApprovedOrganisation(name)
  if (approved) {
    return { name: approved.name, needsReview: false }
  }

  return { name, needsReview: true }
}

export async function submitOrganisationReview(params: {
  submittedName: string
  memberName: string
  memberIc: string
  applicationId: string
  memberRecordId: string
  source: "registration" | "profile"
}) {
  const submittedName = normalizeOrganisationName(params.submittedName)
  const existing = await OrganisationReviewModel.findOne({
    memberRecordId: params.memberRecordId,
    status: "pending",
  })

  if (existing) {
    existing.submittedName = submittedName
    existing.memberName = params.memberName
    existing.source = params.source
    await existing.save()
  } else {
    await OrganisationReviewModel.create({
      ...params,
      submittedName,
      status: "pending",
    })
  }

  await AdminNotificationModel.create({
    type: "organisation_review",
    applicationId: params.applicationId,
    memberName: params.memberName,
    message: `${params.memberName} entered a new organisation: ${submittedName}. Please verify and standardise it.`,
    read: false,
  })

  const { after } = await import("next/server")
  after(() =>
    trySendEmail(
      () => notifyAdminPendingOrganisationReview(params.memberName, submittedName),
      `admin organisation review notice for ${params.applicationId}`
    )
  )
}
