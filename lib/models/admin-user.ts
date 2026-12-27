import mongoose, { Schema } from "mongoose"

export interface AdminUserDocument {
  name: string
  email: string
  icPassport?: string
  position: string
  passwordHash: string
  mustSetPassword: boolean
  inviteTokenHash?: string
  inviteExpiresAt?: Date
  resetTokenHash?: string
  resetExpiresAt?: Date
  isSuperAdmin: boolean
  isActive: boolean
}

const adminUserSchema = new Schema<AdminUserDocument>(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    icPassport: { type: String, unique: true, sparse: true, trim: true },
    position: { type: String, required: true, trim: true, default: "Administrator" },
    passwordHash: { type: String, required: true },
    mustSetPassword: { type: Boolean, default: false },
    inviteTokenHash: String,
    inviteExpiresAt: Date,
    resetTokenHash: String,
    resetExpiresAt: Date,
    isSuperAdmin: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
)

if (mongoose.models.AdminUser) {
  mongoose.deleteModel("AdminUser")
}

export const AdminUserModel = mongoose.model<AdminUserDocument>(
  "AdminUser",
  adminUserSchema
)
