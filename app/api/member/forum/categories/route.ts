import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumCategoryModel } from "@/lib/models/forum-category"
import { getSession } from "@/lib/auth"
import { serializeForumCategory } from "@/lib/forum-utils"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()

    const categories = await ForumCategoryModel.find({ isActive: true })
      .sort({ name: 1 })
      .lean()

    return NextResponse.json({
      categories: categories.map((category) => serializeForumCategory(category)),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load categories"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
