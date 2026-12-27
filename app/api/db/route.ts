import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"

export async function GET() {
  try {
    await connectDB()
    return NextResponse.json({
      ok: true,
      message: "Connected to MongoDB",
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to connect to MongoDB"

    return NextResponse.json({ ok: false, message }, { status: 500 })
  }
}
