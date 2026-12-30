import mongoose, { Schema, models } from "mongoose"
import type { RegistrationMembershipType } from "@/lib/membership-config"
import type { ApplicationPaymentStatus } from "@/lib/payment-config"

export interface MembershipRenewalDocument {
  renewalId: string
  icPassport: string
  memberName: string
  membershipType: RegistrationMembershipType
  amount: number
  currentExpiryDate?: Date
  paymentStatus: ApplicationPaymentStatus
  proofOfPaymentPath?: string
  proofOfPaymentOriginalName?: string
  proofOfPaymentMimeType?: string
  paymentRemarks?: string
  paymentVerifiedDate?: Date
  paymentRejectionReason?: string
  submittedDate: Date
  upgradeToLifetime?: boolean
}

const membershipRenewalSchema = new Schema<MembershipRenewalDocument>(
  {
    renewalId: { type: String, required: true, unique: true },
    icPassport: { type: String, required: true },
    memberName: { type: String, required: true },
    membershipType: {
      type: String,
      enum: ["lifetime", "ordinary", "student", "organisation", "fellowship"],
      required: true,
    },
    amount: { type: Number, required: true },
    currentExpiryDate: Date,
    paymentStatus: {
      type: String,
      enum: ["pending", "pending_verification", "verified", "rejected"],
      default: "pending",
    },
    proofOfPaymentPath: String,
    proofOfPaymentOriginalName: String,
    proofOfPaymentMimeType: String,
    paymentRemarks: String,
    paymentVerifiedDate: Date,
    paymentRejectionReason: String,
    submittedDate: { type: Date, default: Date.now },
    upgradeToLifetime: { type: Boolean, default: false },
  },
  { timestamps: true }
)

if (models.MembershipRenewal) {
  mongoose.deleteModel("MembershipRenewal")
}

export const MembershipRenewalModel = mongoose.model<MembershipRenewalDocument>(
  "MembershipRenewal",
  membershipRenewalSchema
)
