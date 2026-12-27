import mongoose, { Schema, models } from "mongoose"

export interface OrganisationDocument {
  name: string
  normalizedName: string
}

const MODEL_NAME = "Organisation"

const organisationSchema = new Schema<OrganisationDocument>(
  {
    name: { type: String, required: true },
    normalizedName: { type: String, required: true, unique: true },
  },
  { timestamps: true }
)

if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const OrganisationModel = mongoose.model<OrganisationDocument>(
  MODEL_NAME,
  organisationSchema
)
