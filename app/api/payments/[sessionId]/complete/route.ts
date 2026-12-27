import { NextResponse } from "next/server"
import { completePaymentSession } from "@/lib/payment-gateway"
import type { PaymentMethod } from "@/lib/models/payment-transaction"

export async function POST(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> }
) {
  try {
    const { sessionId } = await params
    const body = await request.json()
    const paymentMethod = body.paymentMethod as PaymentMethod

    if (!["card", "fpx", "ewallet"].includes(paymentMethod)) {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 })
    }

    const result = await completePaymentSession(sessionId, paymentMethod)

    return NextResponse.json({
      success: true,
      transactionId: result.payment.transactionId,
      applicationId: result.payment.applicationId,
      redirectUrl: result.redirectUrl,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Payment processing failed"
    const status = message.includes("not found") ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
