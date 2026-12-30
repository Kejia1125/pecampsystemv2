import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { getReceiptTemplate, saveReceiptTemplate } from "@/lib/receipt-template"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied
    await connectDB()
    return NextResponse.json(await getReceiptTemplate())
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load receipt template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied
    await connectDB()
    const body = await request.json()
    return NextResponse.json(await saveReceiptTemplate(body))
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save receipt template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
