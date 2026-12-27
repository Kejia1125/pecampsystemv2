import { NextResponse } from "next/server"
import { getSession, touchSession } from "@/lib/auth"

export async function POST() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  await touchSession()
  return NextResponse.json({ success: true })
}
