"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useMemberProfile } from "@/components/member-profile-provider"
import { getMembershipFee } from "@/lib/membership-config"
import { BANK_PAYMENT_INFO } from "@/lib/payment-config"
import {
  formatMemberDate,
  getDaysUntilExpiry,
} from "@/lib/member-profile"
import {
  Calendar,
  RefreshCw,
  AlertCircle,
  CreditCard,
  Upload,
} from "lucide-react"
import { toast } from "sonner"

const ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]
const MAX_FILE_SIZE = 5 * 1024 * 1024

export default function RenewMembershipPage() {
  const router = useRouter()
  const { profile, isLoading, error } = useMemberProfile()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [paymentRemarks, setPaymentRemarks] = useState("")
  const [upgradeToLifetime, setUpgradeToLifetime] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [fileError, setFileError] = useState("")

  const validateFile = (file: File | null) => {
    if (!file) {
      setFileError("Proof of payment is required (PDF, JPG, or PNG)")
      return false
    }
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setFileError("Accepted formats: PDF, JPG, PNG")
      return false
    }
    if (file.size > MAX_FILE_SIZE) {
      setFileError("File size must be less than 5MB")
      return false
    }
    setFileError("")
    return true
  }

  const handleFileChange = (file: File | null) => {
    setProofFile(file)
    if (file) validateFile(file)
    else setFileError("")
  }

  const handleSubmit = async () => {
    if (!validateFile(proofFile) || !proofFile || !profile) return

    setIsSubmitting(true)
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
    try {
      const formData = new FormData()
      formData.append("proofOfPayment", proofFile)
      if (paymentRemarks.trim()) {
        formData.append("paymentRemarks", paymentRemarks.trim())
      }
      if (upgradeToLifetime) {
        formData.append("upgradeToLifetime", "true")
      }

      const res = await fetch("/api/member/renew", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()

      if (!res.ok) {
        if (res.status === 409 && data.renewalId) {
          router.push(
            `/member/renew/confirmation?renewalId=${data.renewalId}`
          )
          return
        }
        throw new Error(data.error ?? "Failed to submit renewal")
      }

      toast.success("Renewal submitted successfully")
      router.push(data.redirectUrl)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit renewal")
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {error ?? "Unable to load membership information."}
      </div>
    )
  }

  if (profile.isLifetime) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Renew Membership</h1>
          <p className="text-muted-foreground">
            Extend your annual membership by submitting payment proof.
          </p>
        </div>
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Lifetime memberships do not require renewal.
          </AlertDescription>
        </Alert>
        <Button variant="outline" asChild>
          <Link href="/member/profile">Back to Profile</Link>
        </Button>
      </div>
    )
  }

  if (profile.hasPendingRenewal && profile.pendingRenewalId) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Renew Membership</h1>
          <p className="text-muted-foreground">
            Extend your annual membership by submitting payment proof.
          </p>
        </div>
        <Alert className="border-amber-500/50 bg-amber-500/10">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You already have a renewal pending verification. Please wait for
            admin approval or check your renewal status.
          </AlertDescription>
        </Alert>
        <div className="flex gap-3">
          <Button asChild>
            <Link
              href={`/member/renew/confirmation?renewalId=${profile.pendingRenewalId}`}
            >
              View Renewal Status
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/member/payment">View Payment History</Link>
          </Button>
        </div>
      </div>
    )
  }

  const renewalFee = getMembershipFee(
    upgradeToLifetime ? "lifetime" : profile.membershipType
  )
  const daysRemaining = profile.expiryDate
    ? getDaysUntilExpiry(profile.expiryDate)
    : null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Renew Membership</h1>
        <p className="text-muted-foreground">
          Extend your annual membership by submitting payment proof.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <CreditCard className="h-5 w-5" />
              Current Membership
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-3 text-sm">
              <div>
                <p className="text-muted-foreground">Member Name</p>
                <p className="font-semibold">{profile.fullName}</p>
              </div>
              <div>
                <p className="text-muted-foreground">IC/Passport</p>
                <p className="font-semibold">{profile.icPassport}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Membership Type</p>
                <Badge variant="secondary" className="mt-1">
                  {profile.membershipLabel}
                </Badge>
              </div>
            </div>

            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-5 w-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Expires On</p>
                  <p className="font-semibold">
                    {formatMemberDate(profile.expiryDate)}
                  </p>
                  {daysRemaining !== null && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      {daysRemaining} days remaining
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
              <p className="text-sm text-muted-foreground">Renewal Fee</p>
              <p className="text-2xl font-bold text-emerald-600">
                RM{renewalFee}
              </p>
              <p className="text-sm text-muted-foreground">Annual renewal</p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <RefreshCw className="h-5 w-5" />
              Submit Renewal Payment
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {profile.lifetimeEligible ? (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
                <p className="font-medium">Upgrade to Lifetime Membership</p>
                <p className="mt-1 text-muted-foreground">
                  You have paid ordinary membership continuously for {profile.consecutiveAnnualYears ?? 3} years. You can upgrade to lifetime membership with this renewal.
                </p>
                <label className="mt-3 flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={upgradeToLifetime}
                    onChange={(e) => setUpgradeToLifetime(e.target.checked)}
                  />
                  Upgrade to Lifetime Membership (RM{getMembershipFee("lifetime")})
                </label>
              </div>
            ) : null}

            <div className="rounded-lg border bg-muted/30 p-4 text-sm">
              <p className="mb-3 font-medium">
                Payment can be made to the following account:
              </p>
              <div className="space-y-1.5 text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">Account Name:</span>{" "}
                  {BANK_PAYMENT_INFO.accountName}
                </p>
                <p>
                  <span className="font-medium text-foreground">Bank:</span>{" "}
                  {BANK_PAYMENT_INFO.bank}
                </p>
                <p>
                  <span className="font-medium text-foreground">Account Number:</span>{" "}
                  {BANK_PAYMENT_INFO.accountNumber}
                </p>
                <p className="pt-1 font-medium text-emerald-600">
                  Amount to Pay: RM{renewalFee}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="proofOfPayment">
                Upload Proof of Payment (Required) *
              </Label>
              <p className="text-xs text-muted-foreground">
                Upload your proof of payment after making payment (PDF, JPG, or PNG)
              </p>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  ref={fileInputRef}
                  id="proofOfPayment"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) =>
                    handleFileChange(e.target.files?.[0] ?? null)
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Choose File
                </Button>
                <span className="text-sm text-muted-foreground">
                  {proofFile ? proofFile.name : "No file selected"}
                </span>
              </div>
              {fileError && (
                <p className="text-sm text-destructive">{fileError}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="paymentRemarks">Payment Remarks</Label>
              <Textarea
                id="paymentRemarks"
                placeholder="e.g. Renewal payment via CIMB on 02/06/2026. Reference ABC123."
                value={paymentRemarks}
                onChange={(e) => setPaymentRemarks(e.target.value)}
                rows={4}
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                className="flex-1"
                onClick={handleSubmit}
                disabled={isSubmitting || !proofFile}
              >
                {isSubmitting ? "Submitting..." : "Submit Renewal"}
              </Button>
              <Button variant="outline" className="flex-1" asChild>
                <Link href="/member/payment">View Payment History</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
