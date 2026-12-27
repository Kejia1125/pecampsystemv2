import { NextResponse } from "next/server"
import { readStoredFile } from "@/lib/stored-file"

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  try {
    const { filename } = await params
    const { searchParams } = new URL(request.url)
    const download = searchParams.get("download") === "1"
    const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "")
    const stored = await readStoredFile(`proofs/${safeName}`)
    if (!stored) {
      return NextResponse.json({ error: "File not found" }, { status: 404 })
    }

    const ext = safeName.split(".").pop()?.toLowerCase()
    const contentType =
      stored.mimeType ||
      (ext === "pdf"
        ? "application/pdf"
        : ext === "png"
          ? "image/png"
          : "image/jpeg")

    return new NextResponse(stored.data, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"`,
      },
    })
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 })
  }
}
