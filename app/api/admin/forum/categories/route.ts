import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { ForumCategoryModel } from "@/lib/models/forum-category"
import { generateCategoryId, serializeForumCategory } from "@/lib/forum-utils"
import { denyUnlessAdmin } from "@/lib/admin-auth"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const categories = await ForumCategoryModel.find().sort({ name: 1 }).lean()

    return NextResponse.json({
      categories: categories.map((category) => serializeForumCategory(category)),
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load categories"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const { name, description, icon } = body

    if (!name?.trim()) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 })
    }

    await connectDB()

    const category = await ForumCategoryModel.create({
      categoryId: generateCategoryId(),
      name: name.trim(),
      description: description?.trim() ?? "",
      icon: icon?.trim() || "MessageCircle",
    })

    return NextResponse.json(serializeForumCategory(category), { status: 201 })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create category"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
