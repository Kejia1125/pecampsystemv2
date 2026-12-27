import mongoose, { Schema, models } from "mongoose"
import type { MemberStatus, MembershipType, PaymentStatus } from "@/lib/types"

export interface MemberDocument {
  name: string
  email: string
  phone: string
  avatar?: string
  status: MemberStatus
  membershipType: MembershipType
  joinDate: string
  expiryDate: string
  address: string
  occupation: string
  company: string
  icPassport?: string
  dateOfBirth?: string
  gender?: string
  engagementScore: number
  eventsAttended: number
  forumPosts: number
  certificatesEarned: number
  paymentStatus?: PaymentStatus
}

const memberSchema = new Schema<MemberDocument>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phone: { type: String, required: true },
    avatar: String,
    status: {
      type: String,
      enum: ["active", "inactive", "pending", "suspended"],
      default: "pending",
    },
    membershipType: {
      type: String,
      enum: ["regular", "premium", "lifetime", "student"],
      required: true,
    },
    joinDate: { type: String, required: true },
    expiryDate: { type: String, required: true },
    address: { type: String, required: true },
    occupation: { type: String, required: true },
    company: { type: String, required: true },
    icPassport: String,
    dateOfBirth: String,
    gender: String,
    engagementScore: { type: Number, default: 0 },
    eventsAttended: { type: Number, default: 0 },
    forumPosts: { type: Number, default: 0 },
    certificatesEarned: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
    },
  },
  { timestamps: true }
)

export const MemberModel =
  models.Member ?? mongoose.model<MemberDocument>("Member", memberSchema)
