import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  getCertificateTemplate,
  resetCertificateTemplateImage,
  saveCertificateTemplateImage,
} from "@/lib/certificate-template"

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    await getCertificateTemplate()

    const formData = await request.formData()
    const file = formData.get("file")
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Template image is required" }, { status: 400 })
    }

    const template = await saveCertificateTemplateImage(file)
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload certificate template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const template = await resetCertificateTemplateImage()
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reset certificate template"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
