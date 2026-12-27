import mongoose, { Schema, models } from "mongoose"

export type SystemLogLevel = "info" | "warning" | "error"
export type SystemLogCategory = "activity" | "auth" | "error"

export interface SystemLogDocument {
  level: SystemLogLevel
  category: SystemLogCategory
  action: string
  message: string
  actorName?: string
  actorRole?: string
  path?: string
  method?: string
  statusCode?: number
  details?: string
  createdAt: Date
}

const systemLogSchema = new Schema<SystemLogDocument>(
  {
    level: { type: String, enum: ["info", "warning", "error"], required: true },
    category: { type: String, enum: ["activity", "auth", "error"], required: true },
    action: { type: String, required: true },
    message: { type: String, required: true },
    actorName: String,
    actorRole: String,
    path: String,
    method: String,
    statusCode: Number,
    details: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
)

systemLogSchema.index({ createdAt: -1 })
systemLogSchema.index({ category: 1, createdAt: -1 })

export const SystemLogModel =
  models.SystemLog ?? mongoose.model<SystemLogDocument>("SystemLog", systemLogSchema)
