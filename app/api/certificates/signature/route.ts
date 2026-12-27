import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { getSession } from "@/lib/auth"
import { CertificateTemplateModel } from "@/lib/models/certificate-template"
import { type CertificateSignatureRole } from "@/lib/certificate-template"
import { readStoredFile } from "@/lib/stored-file"

function readRole(value: string | null): CertificateSignatureRole | null {
  return value === "chair" || value === "secretary" ? value : null
}

export async function GET(request: Request) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const role = readRole(new URL(request.url).searchParams.get("role"))
    if (!role) {
      return NextResponse.json({ error: "Signature role is required" }, { status: 400 })
    }

    await connectDB()
    const template = await CertificateTemplateModel.findOne({ key: "master" }).lean()
    const storedPath =
      role === "chair" ? template?.chairSignaturePath : template?.secretarySignaturePath
    if (!storedPath) {
      return NextResponse.json({ error: "Signature image not found" }, { status: 404 })
    }

    const stored = await readStoredFile(storedPath)
    if (!stored) {
      return NextResponse.json({ error: "Signature image not found" }, { status: 404 })
    }

    const contentType =
      stored.mimeType || (storedPath.endsWith(".png") ? "image/png" : "image/jpeg")
    return new NextResponse(stored.data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return NextResponse.json({ error: "Signature image not found" }, { status: 404 })
  }
}
