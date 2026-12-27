import path from "path"
import { ALL_MEMBERSHIP_OPTIONS } from "@/lib/membership-config"
import { saveStoredFile } from "@/lib/stored-file"
import {
  CertificateTemplateModel,
  type CertificateTemplateDocument,
} from "@/lib/models/certificate-template"
import {
  getDefaultCertificateTemplate,
  type CertificateTemplateData,
} from "@/lib/certificate-template-shared"

export type { CertificateTemplateData } from "@/lib/certificate-template-shared"
export {
  applyCertificateTemplate,
  getDefaultCertificateTemplate,
} from "@/lib/certificate-template-shared"

const TEMPLATE_DIR = path.join(process.cwd(), "uploads", "certificates")
const TEMPLATE_IMAGE_URL = "/api/certificates/template-image"
const SIGNATURE_IMAGE_URL = "/api/certificates/signature"

export type CertificateSignatureRole = "chair" | "secretary"

function serializeTemplate(
  doc: CertificateTemplateDocument & { updatedAt?: Date }
): CertificateTemplateData {
  const defaults = getDefaultCertificateTemplate()
  const wording = { ...defaults.wording }

  for (const option of ALL_MEMBERSHIP_OPTIONS) {
    const current = doc.wording?.[option.value]
    if (current?.title && current?.certifyLine) {
      wording[option.value] = {
        title: current.title,
        certifyLine: current.certifyLine,
      }
    }
  }

  const customTemplate = Boolean(doc.templateImagePath)
  const customChairSignature = Boolean(doc.chairSignaturePath)
  const customSecretarySignature = Boolean(doc.secretarySignaturePath)
  const version = doc.updatedAt?.getTime() ?? Date.now()
  return {
    templateImageUrl: customTemplate
      ? `${TEMPLATE_IMAGE_URL}?v=${version}`
      : defaults.templateImageUrl,
    customTemplate,
    societyLine: doc.societyLine || defaults.societyLine,
    chairName: doc.chairName || defaults.chairName,
    chairRole: doc.chairRole || defaults.chairRole,
    secretaryName: doc.secretaryName || defaults.secretaryName,
    secretaryRole: doc.secretaryRole || defaults.secretaryRole,
    chairSignatureUrl: customChairSignature
      ? `${SIGNATURE_IMAGE_URL}?role=chair&v=${version}`
      : defaults.chairSignatureUrl,
    secretarySignatureUrl: customSecretarySignature
      ? `${SIGNATURE_IMAGE_URL}?role=secretary&v=${version}`
      : defaults.secretarySignatureUrl,
    customChairSignature,
    customSecretarySignature,
    wording,
    updatedAt: doc.updatedAt?.toISOString(),
  }
}

export async function getCertificateTemplate(): Promise<CertificateTemplateData> {
  const existing = await CertificateTemplateModel.findOne({ key: "master" })
  if (existing) return serializeTemplate(existing)

  const defaults = getDefaultCertificateTemplate()
  const created = await CertificateTemplateModel.create({
    key: "master",
    societyLine: defaults.societyLine,
    chairName: defaults.chairName,
    chairRole: defaults.chairRole,
    secretaryName: defaults.secretaryName,
    secretaryRole: defaults.secretaryRole,
    wording: defaults.wording,
  })
  return serializeTemplate(created)
}

export async function saveCertificateTemplate(
  input: Partial<CertificateTemplateData>
): Promise<CertificateTemplateData> {
  const defaults = getDefaultCertificateTemplate()
  const current = await getCertificateTemplate()
  const wording = { ...current.wording }

  if (input.wording) {
    for (const option of ALL_MEMBERSHIP_OPTIONS) {
      const next = input.wording[option.value]
      if (next?.title?.trim() && next?.certifyLine?.trim()) {
        wording[option.value] = {
          title: next.title.trim(),
          certifyLine: next.certifyLine.trim(),
        }
      }
    }
  }

  const updated = await CertificateTemplateModel.findOneAndUpdate(
    { key: "master" },
    {
      $set: {
        societyLine: input.societyLine?.trim() || current.societyLine || defaults.societyLine,
        chairName: input.chairName?.trim() || current.chairName || defaults.chairName,
        chairRole: input.chairRole?.trim() || current.chairRole || defaults.chairRole,
        secretaryName:
          input.secretaryName?.trim() || current.secretaryName || defaults.secretaryName,
        secretaryRole:
          input.secretaryRole?.trim() || current.secretaryRole || defaults.secretaryRole,
        wording,
      },
    },
    { new: true, upsert: true }
  )

  return serializeTemplate(updated)
}

export async function saveCertificateTemplateImage(file: File) {
  const allowed = new Set(["image/png", "image/jpeg", "image/jpg"])
  if (!allowed.has(file.type)) {
    throw new Error("Template image must be a PNG or JPG file")
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("Template image must be less than 8MB")
  }

  const ext = file.type === "image/png" ? ".png" : ".jpg"
  const filename = `master${ext}`
  await saveStoredFile({
    key: `certificates/${filename}`,
    filename,
    mimeType: file.type,
    originalName: file.name,
    data: Buffer.from(await file.arrayBuffer()),
  })

  await getCertificateTemplate()
  const updated = await CertificateTemplateModel.findOneAndUpdate(
    { key: "master" },
    { $set: { templateImagePath: `certificates/${filename}` } },
    { new: true, upsert: true }
  )

  return serializeTemplate(updated)
}

export async function resetCertificateTemplateImage() {
  const updated = await CertificateTemplateModel.findOneAndUpdate(
    { key: "master" },
    { $unset: { templateImagePath: 1 } },
    { new: true }
  )
  return updated ? serializeTemplate(updated) : getDefaultCertificateTemplate()
}

export function getCertificateTemplateImagePath(storedPath?: string | null) {
  if (!storedPath) return null
  const filename = path.basename(storedPath)
  return path.join(TEMPLATE_DIR, filename)
}

function signatureField(role: CertificateSignatureRole) {
  return role === "chair" ? "chairSignaturePath" : "secretarySignaturePath"
}

export async function saveCertificateSignature(
  role: CertificateSignatureRole,
  file: File
) {
  const allowed = new Set(["image/png", "image/jpeg", "image/jpg"])
  if (!allowed.has(file.type)) {
    throw new Error("Signature image must be a PNG or JPG file")
  }
  if (file.size > 4 * 1024 * 1024) {
    throw new Error("Signature image must be less than 4MB")
  }

  const ext = file.type === "image/png" ? ".png" : ".jpg"
  const filename = `signature-${role}${ext}`
  await saveStoredFile({
    key: `certificates/${filename}`,
    filename,
    mimeType: file.type,
    originalName: file.name,
    data: Buffer.from(await file.arrayBuffer()),
  })

  await getCertificateTemplate()
  const updated = await CertificateTemplateModel.findOneAndUpdate(
    { key: "master" },
    { $set: { [signatureField(role)]: `certificates/${filename}` } },
    { new: true, upsert: true }
  )

  return serializeTemplate(updated)
}

export async function resetCertificateSignature(role: CertificateSignatureRole) {
  const updated = await CertificateTemplateModel.findOneAndUpdate(
    { key: "master" },
    { $unset: { [signatureField(role)]: 1 } },
    { new: true }
  )
  return updated ? serializeTemplate(updated) : getDefaultCertificateTemplate()
}

export function getCertificateSignatureImagePath(
  role: CertificateSignatureRole,
  storedPath?: string | null
) {
  if (!storedPath) return null
  const filename = path.basename(storedPath)
  if (!filename.startsWith(`signature-${role}`)) return null
  return path.join(TEMPLATE_DIR, filename)
}
