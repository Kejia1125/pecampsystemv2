import mongoose, { Schema, models } from "mongoose"

export interface StoredFileDocument {
  key: string
  filename: string
  mimeType: string
  originalName?: string
  size: number
  data: Buffer
}

const MODEL_NAME = "StoredFile"

const storedFileSchema = new Schema<StoredFileDocument>(
  {
    key: { type: String, required: true, unique: true, trim: true },
    filename: { type: String, required: true, trim: true },
    mimeType: { type: String, required: true, trim: true },
    originalName: { type: String, trim: true },
    size: { type: Number, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
)

if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const StoredFileModel = mongoose.model<StoredFileDocument>(
  MODEL_NAME,
  storedFileSchema
)
