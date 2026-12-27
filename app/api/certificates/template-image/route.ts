import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { getSession } from "@/lib/auth"
import { CertificateTemplateModel } from "@/lib/models/certificate-template"
import { readStoredFile } from "@/lib/stored-file"

export async function GET(request: Request) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()
    const template = await CertificateTemplateModel.findOne({ key: "master" }).lean()
    if (!template?.templateImagePath) {
      return NextResponse.redirect(new URL("/certificates/fellow-original.png", request.url))
    }

    const stored = await readStoredFile(template.templateImagePath)
    if (!stored) {
      return NextResponse.redirect(new URL("/certificates/fellow-original.png", request.url))
    }

    const contentType =
      stored.mimeType ||
      (template.templateImagePath.endsWith(".png") ? "image/png" : "image/jpeg")
    return new NextResponse(stored.data, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    })
  } catch {
    return NextResponse.json({ error: "Template image not found" }, { status: 404 })
  }
}
