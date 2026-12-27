import mongoose, { Schema, models } from "mongoose"

export interface ForumCategoryDocument {
  categoryId: string
  name: string
  description: string
  icon: string
  postCount: number
  isActive: boolean
}

const forumCategorySchema = new Schema<ForumCategoryDocument>(
  {
    categoryId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    icon: { type: String, default: "MessageCircle" },
    postCount: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
)

export const ForumCategoryModel =
  models.ForumCategory ??
  mongoose.model<ForumCategoryDocument>("ForumCategory", forumCategorySchema)
