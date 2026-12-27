"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { CreditCard, Landmark, Smartphone, ShieldCheck } from "lucide-react"
import { toast } from "sonner"

type PaymentMethod = "card" | "fpx" | "ewallet"

type PaymentSession = {
  sessionId: string
  transactionId: string
  paymentType: "registration" | "renewal"
  applicationId: string
  amount: number
  paymentStatus: string
  memberName: string
  membershipLabel: string
}

const FPX_BANKS = [
  "Maybank2u",
  "CIMB Clicks",
  "Public Bank",
  "RHB Now",
  "Hong Leong Connect",
  "AmOnline",
  "Bank Islam",
]

const EWALLETS = ["Touch 'n Go eWallet", "GrabPay", "Boost", "ShopeePay"]

function CheckoutContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const sessionId = searchParams.get("sessionId")
  const [session, setSession] = useState<PaymentSession | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isPaying, setIsPaying] = useState(false)
  const [method, setMethod] = useState<PaymentMethod>("card")
  const [cardName, setCardName] = useState("")
  const [cardNumber, setCardNumber] = useState("")
  const [expiry, setExpiry] = useState("")
  const [cvv, setCvv] = useState("")
  const [bank, setBank] = useState("")
  const [wallet, setWallet] = useState("")

  useEffect(() => {
    if (!sessionId) {
      setError("Payment session not found")
      setIsLoading(false)
      return
    }

    const loadSession = async () => {
      try {
        const res = await fetch(`/api/payments/${sessionId}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load payment")
        setSession(data)
        if (data.paymentStatus === "paid") {
          router.replace(
            data.paymentType === "renewal"
              ? "/member/payment"
              : `/register/confirmation?applicationId=${data.applicationId}`
          )
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load payment")
      } finally {
        setIsLoading(false)
      }
    }

    loadSession()
  }, [sessionId, router])

  const formattedCardNumber = useMemo(
    () =>
      cardNumber
        .replace(/\D/g, "")
        .slice(0, 16)
        .replace(/(\d{4})(?=\d)/g, "$1 "),
    [cardNumber]
  )

  const validate = () => {
    if (method === "card") {
      const digits = cardNumber.replace(/\D/g, "")
      if (!cardName.trim()) return "Cardholder name is required"
      if (digits.length < 13) return "Enter a valid card number"
      if (!/^\d{2}\/\d{2}$/.test(expiry)) return "Expiry must be MM/YY"
      if (!/^\d{3,4}$/.test(cvv)) return "Enter a valid CVV"
    }
    if (method === "fpx" && !bank) return "Please select a bank"
    if (method === "ewallet" && !wallet) return "Please select an e-wallet"
    return null
  }

  const handlePay = async () => {
    const validationError = validate()
    if (validationError) {
      toast.error(validationError)
      return
    }
    if (!sessionId) return

    setIsPaying(true)
    try {
      const res = await fetch(`/api/payments/${sessionId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: method }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Payment failed")

      toast.success("Payment successful")
      router.push(data.redirectUrl)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Payment failed")
    } finally {
      setIsPaying(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !session) {
    return (
      <div className="mx-auto max-w-lg space-y-6 py-12 text-center">
        <p className="text-muted-foreground">{error ?? "Payment session not found"}</p>
        <Button asChild>
          <Link href="/">Return to Home Page</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6 lg:grid-cols-5">
      <Card className="lg:col-span-3 border-border/50 shadow-lg">
        <CardHeader>
          <CardTitle className="text-2xl">PECAMP Payment Gateway</CardTitle>
          <p className="text-sm text-muted-foreground">
            Pay securely with card, FPX online banking, or e-wallet.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <Button
              type="button"
              variant={method === "card" ? "default" : "outline"}
              onClick={() => setMethod("card")}
            >
              <CreditCard className="mr-2 h-4 w-4" />
              Card
            </Button>
            <Button
              type="button"
              variant={method === "fpx" ? "default" : "outline"}
              onClick={() => setMethod("fpx")}
            >
              <Landmark className="mr-2 h-4 w-4" />
              FPX
            </Button>
            <Button
              type="button"
              variant={method === "ewallet" ? "default" : "outline"}
              onClick={() => setMethod("ewallet")}
            >
              <Smartphone className="mr-2 h-4 w-4" />
              E-Wallet
            </Button>
          </div>

          {method === "card" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="cardName">Cardholder Name</Label>
                <Input
                  id="cardName"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="Name on card"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cardNumber">Card Number</Label>
                <Input
                  id="cardNumber"
                  value={formattedCardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="ACCT-000003"
                  inputMode="numeric"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="expiry">Expiry</Label>
                  <Input
                    id="expiry"
                    value={expiry}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 4)
                      setExpiry(
                        digits.length > 2
                          ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                          : digits
                      )
                    }}
                    placeholder="MM/YY"
                    inputMode="numeric"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cvv">CVV</Label>
                  <Input
                    id="cvv"
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="123"
                    inputMode="numeric"
                  />
                </div>
              </div>
            </div>
          )}

          {method === "fpx" && (
            <div className="space-y-2">
              <Label>Select Bank</Label>
              <Select value={bank} onValueChange={setBank}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose your bank" />
                </SelectTrigger>
                <SelectContent>
                  {FPX_BANKS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {method === "ewallet" && (
            <div className="space-y-2">
              <Label>Select E-Wallet</Label>
              <Select value={wallet} onValueChange={setWallet}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose your e-wallet" />
                </SelectTrigger>
                <SelectContent>
                  {EWALLETS.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            Payment is processed immediately. Your membership record is updated
            after a successful transaction.
          </div>

          <Button className="w-full" size="lg" onClick={handlePay} disabled={isPaying}>
            {isPaying ? "Processing payment..." : `Pay RM${session.amount.toFixed(2)}`}
          </Button>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2 h-fit border-border/50 shadow-lg">
        <CardHeader>
          <CardTitle className="text-lg">Payment Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Payer</span>
            <span className="font-medium">{session.memberName}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Purpose</span>
            <span className="font-medium capitalize">{session.paymentType}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Membership</span>
            <span className="font-medium">{session.membershipLabel}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Reference</span>
            <span className="font-mono font-medium">{session.applicationId}</span>
          </div>
          <div className="flex justify-between gap-4 border-t pt-3 text-base">
            <span className="font-medium">Amount</span>
            <span className="font-bold text-primary">RM{session.amount.toFixed(2)}</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default function PaymentCheckoutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center bg-[#f8f9fa] p-4 py-10 dark:bg-muted/40">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          }
        >
          <CheckoutContent />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
