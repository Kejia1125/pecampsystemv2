import mongoose, { Schema, models } from "mongoose"
import type { ReceiptTemplateData } from "@/lib/receipt-template-shared"

export interface ReceiptTemplateDocument extends ReceiptTemplateData {
  key: string
}

const MODEL_NAME = "ReceiptTemplate"

const receiptTemplateSchema = new Schema<ReceiptTemplateDocument>(
  {
    key: { type: String, required: true, unique: true, default: "master" },
    englishName: { type: String, required: true },
    malayName: { type: String, required: true },
    registrationNumber: { type: String, required: true },
    address: { type: String, required: true },
    email: { type: String, required: true },
    website: { type: String, required: true },
    title: { type: String, required: true },
    treasurerName: { type: String, required: true },
    treasurerRole: { type: String, required: true },
    treasurerSignaturePath: String,
    note: { type: String, required: true },
  },
  { timestamps: true }
)

if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const ReceiptTemplateModel = mongoose.model<ReceiptTemplateDocument>(
  MODEL_NAME,
  receiptTemplateSchema
)
