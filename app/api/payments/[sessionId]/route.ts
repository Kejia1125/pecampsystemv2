import { NextResponse } from "next/server"
import { getPaymentSession } from "@/lib/payment-gateway"

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params
    const payment = await getPaymentSession(sessionId)
    if (!payment) {
      return NextResponse.json({ error: "Payment session not found" }, { status: 404 })
    }

    return NextResponse.json(payment)
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load payment session"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
