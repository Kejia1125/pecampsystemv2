import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  getCertificateTemplate,
  saveCertificateTemplate,
} from "@/lib/certificate-template"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    return NextResponse.json(await getCertificateTemplate())
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load certificate template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const body = await request.json()
    const template = await saveCertificateTemplate(body)
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to save certificate template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
