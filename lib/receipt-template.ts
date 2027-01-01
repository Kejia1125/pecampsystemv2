import { ReceiptTemplateModel } from "@/lib/models/receipt-template"
import {
  DEFAULT_TREASURER_SIGNATURE_URL,
  getDefaultReceiptTemplate,
  type ReceiptTemplateData,
} from "@/lib/receipt-template-shared"
import { saveStoredFile } from "@/lib/stored-file"

function readText(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback
}

export async function getReceiptTemplate(): Promise<ReceiptTemplateData> {
  const defaults = getDefaultReceiptTemplate()
  const doc = await ReceiptTemplateModel.findOne({ key: "master" }).lean()
  if (!doc) return defaults
  return {
    englishName: doc.englishName || defaults.englishName,
    malayName: doc.malayName || defaults.malayName,
    registrationNumber: doc.registrationNumber || defaults.registrationNumber,
    address: doc.address || defaults.address,
    email: doc.email || defaults.email,
    website: doc.website || defaults.website,
    title: doc.title || defaults.title,
    treasurerName: doc.treasurerName || defaults.treasurerName,
    treasurerRole: doc.treasurerRole || defaults.treasurerRole,
    treasurerSignaturePath: doc.treasurerSignaturePath,
    treasurerSignatureUrl: doc.treasurerSignaturePath
      ? `/api/receipts/signature?v=${doc.updatedAt ? new Date(doc.updatedAt).getTime() : Date.now()}`
      : DEFAULT_TREASURER_SIGNATURE_URL,
    note: doc.note || defaults.note,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  }
}

export async function saveReceiptTemplate(body: Record<string, unknown>) {
  const defaults = getDefaultReceiptTemplate()
  const next = {
    englishName: readText(body.englishName, defaults.englishName),
    malayName: readText(body.malayName, defaults.malayName),
    registrationNumber: readText(body.registrationNumber, defaults.registrationNumber),
    address: readText(body.address, defaults.address),
    email: readText(body.email, defaults.email),
    website: readText(body.website, defaults.website),
    title: readText(body.title, defaults.title),
    treasurerName: readText(body.treasurerName, defaults.treasurerName),
    treasurerRole: readText(body.treasurerRole, defaults.treasurerRole),
    note: readText(body.note, defaults.note),
  }

  await ReceiptTemplateModel.findOneAndUpdate(
    { key: "master" },
    { $set: next },
    { upsert: true, new: true }
  )

  return getReceiptTemplate()
}

export async function saveTreasurerSignature(file: File) {
  const allowed = new Set(["image/png", "image/jpeg", "image/jpg"])
  if (!allowed.has(file.type)) {
    throw new Error("Signature image must be a PNG or JPG file")
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error("Signature image must be less than 4MB")
  }

  const ext = file.type === "image/png" ? ".png" : ".jpg"
  const filename = `treasurer-signature${ext}`
  const key = `receipts/${filename}`
  await saveStoredFile({
    key,
    filename,
    mimeType: file.type,
    originalName: file.name,
    data: Buffer.from(await file.arrayBuffer()),
  })

  const existing = await ReceiptTemplateModel.findOne({ key: "master" })
  if (!existing) {
    await ReceiptTemplateModel.create({
      key: "master",
      ...getDefaultReceiptTemplate(),
      treasurerSignaturePath: key,
    })
  } else {
    existing.treasurerSignaturePath = key
    await existing.save()
  }

  return getReceiptTemplate()
}

export async function clearTreasurerSignature() {
  await ReceiptTemplateModel.updateOne(
    { key: "master" },
    { $unset: { treasurerSignaturePath: 1 } }
  )
  return getReceiptTemplate()
}
