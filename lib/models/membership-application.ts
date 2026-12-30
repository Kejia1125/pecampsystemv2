import mongoose, { Schema, models } from "mongoose"
import type { RegistrationMembershipType } from "@/lib/membership-config"
import type { ApplicationPaymentStatus } from "@/lib/payment-config"

export type ApprovalStatus = "pending" | "approved" | "rejected"

export interface MembershipApplicationDocument {
  applicationId: string
  memberId?: string
  fullName: string
  icPassport: string
  email: string
  phone: string
  dateOfBirth: string
  gender: string
  occupation: string
  company: string
  university?: string
  programmeOfStudy?: string
  fieldOfStudy?: string
  academicQualifications?: string
  professionalBackground?: string
  fieldOfExpertise?: string
  membershipType: RegistrationMembershipType
  passwordHash: string
  mustSetPassword: boolean
  inviteTokenHash?: string
  inviteExpiresAt?: Date
  resetTokenHash?: string
  resetExpiresAt?: Date
  renewalReminderExpiry?: Date
  expiryNoticeExpiry?: Date
  applicationDate: Date
  approvalStatus: ApprovalStatus
  approvalDate?: Date
  adminRemarks?: string
  paymentStatus: ApplicationPaymentStatus
  paymentAmount: number
  proofOfPaymentPath?: string
  proofOfPaymentOriginalName?: string
  proofOfPaymentMimeType?: string
  paymentRemarks?: string
  paymentVerifiedDate?: Date
  paymentRejectionReason?: string
  studentProofPath?: string
  studentProofOriginalName?: string
  studentProofMimeType?: string
  accountActive: boolean
  certificateIssued: boolean
  certificateNumber?: string
  certificateIssueDate?: Date
  certificateRecipientName?: string
  certificateMemberId?: string
  certificateTitle?: string
  certificateCertifyLine?: string
  certificateSocietyLine?: string
  certificateChairName?: string
  certificateChairRole?: string
  certificateSecretaryName?: string
  certificateSecretaryRole?: string
}

const membershipApplicationSchema = new Schema<MembershipApplicationDocument>(
  {
    applicationId: { type: String, required: true, unique: true },
    memberId: { type: String, unique: true, sparse: true },
    fullName: { type: String, required: true },
    icPassport: { type: String, required: true, unique: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    dateOfBirth: { type: String, required: true },
    gender: { type: String, required: true },
    occupation: { type: String, required: true },
    company: { type: String, required: true },
    university: String,
    programmeOfStudy: String,
    fieldOfStudy: String,
    academicQualifications: String,
    professionalBackground: String,
    fieldOfExpertise: String,
    membershipType: {
      type: String,
      enum: ["lifetime", "ordinary", "student", "organisation", "fellowship"],
      required: true,
    },
    passwordHash: { type: String, required: true },
    mustSetPassword: { type: Boolean, default: false },
    inviteTokenHash: String,
    inviteExpiresAt: Date,
    resetTokenHash: String,
    resetExpiresAt: Date,
    renewalReminderExpiry: Date,
    applicationDate: { type: Date, default: Date.now },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
    },
    approvalDate: Date,
    adminRemarks: String,
    paymentStatus: {
      type: String,
      enum: ["pending", "pending_verification", "verified", "rejected"],
      default: "pending",
    },
    paymentAmount: { type: Number, required: true },
    proofOfPaymentPath: String,
    proofOfPaymentOriginalName: String,
    proofOfPaymentMimeType: String,
    paymentRemarks: String,
    paymentVerifiedDate: Date,
    paymentRejectionReason: String,
    studentProofPath: String,
    studentProofOriginalName: String,
    studentProofMimeType: String,
    accountActive: { type: Boolean, default: false },
    certificateIssued: { type: Boolean, default: false },
    certificateNumber: String,
    certificateIssueDate: Date,
    certificateRecipientName: String,
    certificateMemberId: String,
    certificateTitle: String,
    certificateCertifyLine: String,
    certificateSocietyLine: String,
    certificateChairName: String,
    certificateChairRole: String,
    certificateSecretaryName: String,
    certificateSecretaryRole: String,
  },
  { timestamps: true }
)

if (models.MembershipApplication) {
  mongoose.deleteModel("MembershipApplication")
}

export const MembershipApplicationModel =
  mongoose.model<MembershipApplicationDocument>(
    "MembershipApplication",
    membershipApplicationSchema
  )
