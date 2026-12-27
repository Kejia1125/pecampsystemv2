import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import {
  getCertificateTemplate,
  resetCertificateSignature,
  saveCertificateSignature,
  type CertificateSignatureRole,
} from "@/lib/certificate-template"

function readRole(value: unknown): CertificateSignatureRole | null {
  return value === "chair" || value === "secretary" ? value : null
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    await getCertificateTemplate()

    const formData = await request.formData()
    const role = readRole(formData.get("role"))
    const file = formData.get("file")
    if (!role) {
      return NextResponse.json({ error: "Signature role is required" }, { status: 400 })
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Signature image is required" }, { status: 400 })
    }

    const template = await saveCertificateSignature(role, file)
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to upload signature"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()
    const role = readRole(new URL(request.url).searchParams.get("role"))
    if (!role) {
      return NextResponse.json({ error: "Signature role is required" }, { status: 400 })
    }

    const template = await resetCertificateSignature(role)
    return NextResponse.json(template)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to restore signature"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
