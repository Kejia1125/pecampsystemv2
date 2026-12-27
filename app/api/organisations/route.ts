import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { listApprovedOrganisations } from "@/lib/organisation"

export async function GET() {
  try {
    await connectDB()
    const organisations = await listApprovedOrganisations()
    return NextResponse.json({ organisations })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load organisations"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
