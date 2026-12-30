import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  clearTreasurerSignature,
  saveTreasurerSignature,
} from "@/lib/receipt-template"

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Signature image is required" }, { status: 400 })
    }

    const template = await saveTreasurerSignature(file)
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload signature"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const template = await clearTreasurerSignature()
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to remove signature"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
