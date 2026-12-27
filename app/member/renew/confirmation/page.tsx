"use client"

import { useEffect, useState, Suspense } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { CheckCircle, Clock, RefreshCw } from "lucide-react"

type RenewalDetails = {
  renewalId: string
  memberName: string
  membershipLabel: string
  amount: number
  paymentStatus: string
  paymentStatusLabel: string
  submittedDate: string
}

function formatDate(dateString: string) {
  const d = new Date(dateString)
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ]
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

function RenewalConfirmationContent() {
  const searchParams = useSearchParams()
  const renewalId = searchParams.get("renewalId")
  const [renewal, setRenewal] = useState<RenewalDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!renewalId) {
      setError("Renewal reference not found")
      setIsLoading(false)
      return
    }

    const loadRenewal = async () => {
      try {
        const res = await fetch(`/api/member/renew/${renewalId}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load renewal")
        setRenewal(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load renewal")
      } finally {
        setIsLoading(false)
      }
    }

    loadRenewal()
  }, [renewalId])

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !renewal) {
    return (
      <div className="space-y-6 py-12 text-center">
        <p className="text-muted-foreground">{error ?? "Renewal not found"}</p>
        <Button variant="outline" asChild>
          <Link href="/member/payment">View Payment History</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
          <CheckCircle className="h-8 w-8 text-emerald-600" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">
          {renewal.paymentStatus === "verified"
            ? "Renewal Payment Verified"
            : "Renewal Submitted"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {renewal.paymentStatus === "verified"
            ? "Your membership has been extended after payment verification."
            : "Your renewal payment has been submitted and is pending verification."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <RefreshCw className="h-5 w-5" />
            Renewal Details
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Reference</span>
            <span className="font-mono font-medium">{renewal.renewalId}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Member</span>
            <span className="font-medium">{renewal.memberName}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Membership</span>
            <span className="font-medium">{renewal.membershipLabel}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Amount</span>
            <span className="font-medium">RM{renewal.amount.toFixed(2)}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-muted-foreground">Submitted</span>
            <span className="font-medium">
              {formatDate(renewal.submittedDate)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4 border-t pt-4">
            <span className="text-muted-foreground">Status</span>
            <Badge
              variant="outline"
              className="bg-amber-500/10 text-amber-600 border-amber-500/20"
            >
              <Clock className="mr-1 h-3 w-3" />
              {renewal.paymentStatusLabel}
            </Badge>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button className="flex-1" asChild>
          <Link href="/member/dashboard">Go to Dashboard</Link>
        </Button>
        <Button variant="outline" className="flex-1" asChild>
          <Link href="/member/payment">View Payment History</Link>
        </Button>
      </div>
    </div>
  )
}

export default function RenewalConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      }
    >
      <RenewalConfirmationContent />
    </Suspense>
  )
}
