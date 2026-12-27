"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { CheckCircle, Clock, Home } from "lucide-react"

type ApplicationDetails = {
  applicationId: string
  paymentAmount: number
  approvalStatusLabel: string
  paymentStatus: string
  paymentStatusLabel: string
}

function ConfirmationContent() {
  const searchParams = useSearchParams()
  const applicationId = searchParams.get("applicationId")
  const [application, setApplication] = useState<ApplicationDetails | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!applicationId) {
      setError("Application reference not found")
      setIsLoading(false)
      return
    }

    const loadApplication = async () => {
      try {
        const res = await fetch(`/api/applications/${applicationId}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load application")
        setApplication(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load application")
      } finally {
        setIsLoading(false)
      }
    }

    loadApplication()
  }, [applicationId])

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !application) {
    return (
      <div className="mx-auto max-w-lg space-y-6 py-12 text-center">
        <p className="text-muted-foreground">{error ?? "Application not found"}</p>
        <Button asChild>
          <Link href="/">Return to Home Page</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card className="border-border/50 shadow-lg">
        <CardContent className="space-y-6 p-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
              <CheckCircle className="h-8 w-8 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Application Submitted Successfully
            </h1>
            <p className="text-muted-foreground">
              Thank you for your membership application.
            </p>
          </div>

          <div className="rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed text-muted-foreground">
            <p>Your application and proof of payment have been received successfully.</p>
            <p className="mt-2">
              Your membership application is currently pending administrative review
              and payment verification.
            </p>
            <p className="mt-2">
              We will notify you via email once your application has been reviewed.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm font-medium text-amber-700">
              <Clock className="h-4 w-4 shrink-0" />
              Application Status: {application.approvalStatusLabel}
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-sm font-medium text-sky-700">
              <Clock className="h-4 w-4 shrink-0" />
              Payment Status: {application.paymentStatusLabel}
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">Application ID</span>
              <span className="font-mono font-medium">{application.applicationId}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted-foreground">Payment Amount</span>
              <span className="font-medium">
                RM{application.paymentAmount.toFixed(2)}
              </span>
            </div>
          </div>

          <Button className="w-full" size="lg" asChild>
            <Link href="/">
              <Home className="mr-2 h-4 w-4" />
              Return to Home Page
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

export default function RegisterConfirmationPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/5">
      <main className="flex min-h-screen items-center justify-center p-4 py-12">
        <Suspense
          fallback={
            <div className="flex min-h-[50vh] items-center justify-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          }
        >
          <ConfirmationContent />
        </Suspense>
      </main>
    </div>
  )
}
