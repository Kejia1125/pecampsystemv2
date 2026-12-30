import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { getSession } from "@/lib/auth"
import { ReceiptTemplateModel } from "@/lib/models/receipt-template"
import { readStoredFile } from "@/lib/stored-file"

export async function GET() {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()
    const template = await ReceiptTemplateModel.findOne({ key: "master" }).lean()
    const storedPath = template?.treasurerSignaturePath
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
