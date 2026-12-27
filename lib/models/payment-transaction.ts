import mongoose, { Schema, Types } from "mongoose"

export type PaymentMethod = "card" | "fpx" | "ewallet"
export type TransactionPaymentStatus = "pending" | "paid" | "failed"
export type PaymentPurpose = "registration" | "renewal"

export interface PaymentTransactionDocument {
  transactionId: string
  sessionId: string
  paymentType: PaymentPurpose
  applicationId: string
  applicationRef: Types.ObjectId
  renewalId?: string
  renewalRef?: Types.ObjectId
  amount: number
  paymentMethod?: PaymentMethod
  paymentStatus: TransactionPaymentStatus
  paymentDate?: Date
  gatewayReference?: string
}

const paymentTransactionSchema = new Schema<PaymentTransactionDocument>(
  {
    transactionId: { type: String, required: true, unique: true },
    sessionId: { type: String, required: true, unique: true },
    paymentType: {
      type: String,
      enum: ["registration", "renewal"],
      required: true,
      default: "registration",
    },
    applicationId: { type: String, required: true },
    applicationRef: {
      type: Schema.Types.ObjectId,
      ref: "MembershipApplication",
      required: true,
    },
    renewalId: String,
    renewalRef: { type: Schema.Types.ObjectId, ref: "MembershipRenewal" },
    amount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ["card", "fpx", "ewallet"] },
    paymentStatus: {
      type: String,
      enum: ["pending", "paid", "failed"],
      default: "pending",
    },
    paymentDate: Date,
    gatewayReference: String,
  },
  { timestamps: true }
)

if (mongoose.models.PaymentTransaction) {
  mongoose.deleteModel("PaymentTransaction")
}

export const PaymentTransactionModel = mongoose.model<PaymentTransactionDocument>(
  "PaymentTransaction",
  paymentTransactionSchema
)
