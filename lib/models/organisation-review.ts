import mongoose, { Schema, models } from "mongoose"

export type OrganisationReviewStatus = "pending" | "approved"

export interface OrganisationReviewDocument {
  submittedName: string
  memberName: string
  memberIc: string
  applicationId: string
  memberRecordId: string
  source: "registration" | "profile"
  status: OrganisationReviewStatus
  standardizedName?: string
}

const MODEL_NAME = "OrganisationReview"

const organisationReviewSchema = new Schema<OrganisationReviewDocument>(
  {
    submittedName: { type: String, required: true },
    memberName: { type: String, required: true },
    memberIc: { type: String, required: true },
    applicationId: { type: String, required: true },
    memberRecordId: { type: String, required: true },
    source: {
      type: String,
      enum: ["registration", "profile"],
      required: true,
    },
    status: {
      type: String,
      enum: ["pending", "approved"],
      default: "pending",
    },
    standardizedName: String,
  },
  { timestamps: true }
)

if (models[MODEL_NAME]) {
  mongoose.deleteModel(MODEL_NAME)
}

export const OrganisationReviewModel = mongoose.model<OrganisationReviewDocument>(
  MODEL_NAME,
  organisationReviewSchema
)
