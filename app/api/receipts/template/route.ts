import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { getSession } from "@/lib/auth"
import { getReceiptTemplate } from "@/lib/receipt-template"

export async function GET() {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    await connectDB()
    return NextResponse.json(await getReceiptTemplate())
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load receipt template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
