import mongoose, { Schema, models } from "mongoose"
import type { RegistrationMembershipType } from "@/lib/membership-config"
import type { CertificateWording } from "@/lib/certificate-template-shared"

export type { CertificateWording }

export interface CertificateTemplateDocument {
  key: string
  templateImagePath?: string
  societyLine: string
  chairName: string
  chairRole: string
  secretaryName: string
  secretaryRole: string
  chairSignaturePath?: string
  secretarySignaturePath?: string
  wording: Record<RegistrationMembershipType, CertificateWording>
}

const MODEL_NAME = "CertificateTemplate"

const wordingSchema = new Schema<CertificateWording>(
  {
    title: { type: String, required: true },
    certifyLine: { type: String, required: true },
  },
  { _id: false }
)

const certificateTemplateSchema = new Schema<CertificateTemplateDocument>(
  {
    key: { type: String, required: true, unique: true, default: "master" },
    templateImagePath: String,
    societyLine: { type: String, required: true },
    chairName: { type: String, required: true },
    chairRole: { type: String, required: true },
    secretaryName: { type: String, required: true },
    secretaryRole: { type: String, required: true },
    chairSignaturePath: String,
    secretarySignaturePath: String,
    wording: {
      fellowship: { type: wordingSchema, required: true },
      lifetime: { type: wordingSchema, required: true },
      ordinary: { type: wordingSchema, required: true },
      student: { type: wordingSchema, required: true },
      organisation: { type: wordingSchema, required: true },
    },
  },
  { timestamps: true }
)

if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const CertificateTemplateModel = mongoose.model<CertificateTemplateDocument>(
  MODEL_NAME,
  certificateTemplateSchema
)
