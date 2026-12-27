"use client"

import { useState } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PortalPageHeader } from "@/components/portal-page-header"
import { PortalStatCard } from "@/components/portal-stat-card"
import { StatusBadge } from "@/components/status-badge"
import { useMemberProfile } from "@/components/member-profile-provider"
import { toast } from "sonner"
import {
  buildPaymentReceipt,
  downloadPaymentReceiptPdf,
} from "@/lib/payment-receipt"
import {
  formatMemberDateShort,
  getDaysUntilExpiry,
  capitalize,
} from "@/lib/member-profile"
import type { MemberPaymentRecord } from "@/lib/member-profile"
import {
  CreditCard,
  Clock,
  CheckCircle,
  XCircle,
  FileText,
  Calendar,
  DollarSign,
  RefreshCw,
  Download,
} from "lucide-react"

function formatDate(dateString: string) {
  const d = new Date(dateString)
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ]
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`
}

function getPaymentStatusBadge(payment: MemberPaymentRecord) {
  switch (payment.paymentStatus) {
    case "pending":
    case "pending_verification":
      return (
        <Badge
          variant="outline"
          className="h-auto max-w-full shrink whitespace-normal bg-amber-500/10 text-amber-600 border-amber-500/20"
        >
          <Clock className="mr-1 h-3 w-3 shrink-0" />
          {payment.paymentStatusLabel}
        </Badge>
      )
    case "verified":
      return (
        <Badge
          variant="outline"
          className="h-auto max-w-full shrink whitespace-normal bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
        >
          <CheckCircle className="mr-1 h-3 w-3 shrink-0" />
          {payment.paymentStatusLabel}
        </Badge>
      )
    case "rejected":
      return (
        <Badge
          variant="outline"
          className="h-auto max-w-full shrink whitespace-normal bg-red-500/10 text-red-600 border-red-500/20"
        >
          <XCircle className="mr-1 h-3 w-3 shrink-0" />
          {payment.paymentStatusLabel}
        </Badge>
      )
    default:
      return <Badge variant="outline">{payment.paymentStatusLabel}</Badge>
  }
}

function PaymentTable({
  payments,
  onDownload,
  downloadingId,
}: {
  payments: MemberPaymentRecord[]
  onDownload: (payment: MemberPaymentRecord) => void
  downloadingId: string | null
}) {
  if (payments.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <FileText className="mx-auto h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4">No payment records found</p>
      </div>
    )
  }

  return (
    <>
    <div className="hidden xl:block">
      <Table className="table-fixed">
        <TableHeader>
          <TableRow>
            <TableHead className="w-[16%] whitespace-normal">Date</TableHead>
            <TableHead className="w-[14%] whitespace-normal">Type</TableHead>
            <TableHead className="w-[26%] whitespace-normal">Membership</TableHead>
            <TableHead className="w-[14%] whitespace-normal text-right">Amount</TableHead>
            <TableHead className="w-[16%] whitespace-normal">Status</TableHead>
            <TableHead className="w-[14%] text-right whitespace-normal">Receipt</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {payments.map((payment) => (
            <TableRow key={payment.id}>
              <TableCell className="whitespace-normal align-middle text-muted-foreground">
                {formatDate(payment.paymentDate)}
              </TableCell>
              <TableCell className="whitespace-normal align-middle">
                <Badge
                  variant="secondary"
                  className="h-auto whitespace-normal capitalize bg-blue-500/10 text-blue-600 border-blue-500/20"
                >
                  {payment.paymentType}
                </Badge>
              </TableCell>
              <TableCell className="min-w-0 whitespace-normal break-words align-middle font-medium">
                {payment.membershipLabel}
              </TableCell>
              <TableCell className="whitespace-nowrap text-right font-semibold align-middle">
                RM{payment.amount.toFixed(2)}
              </TableCell>
              <TableCell className="whitespace-normal align-middle">
                {getPaymentStatusBadge(payment)}
              </TableCell>
              <TableCell className="text-right align-middle">
                {payment.paymentStatus === "verified" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={downloadingId === payment.id}
                    onClick={() => onDownload(payment)}
                  >
                    <Download className="mr-2 h-4 w-4 shrink-0" />
                    {downloadingId === payment.id ? "Preparing..." : "Download"}
                  </Button>
                ) : (
                  <span className="text-sm text-muted-foreground">—</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
    <div className="space-y-3 xl:hidden">
      {payments.map((payment) => (
        <div key={payment.id} className="rounded-xl border p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{payment.membershipLabel}</p>
              <p className="text-sm text-muted-foreground">{formatDate(payment.paymentDate)}</p>
            </div>
            {getPaymentStatusBadge(payment)}
          </div>
          <dl className="mt-4 grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Type</dt>
            <dd className="capitalize">{payment.paymentType}</dd>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-semibold">RM{payment.amount.toFixed(2)}</dd>
          </dl>
          <div className="mt-3 flex justify-end">
            {payment.paymentStatus === "verified" ? (
              <Button
                variant="outline"
                size="sm"
                disabled={downloadingId === payment.id}
                onClick={() => onDownload(payment)}
              >
                <Download className="mr-2 h-4 w-4 shrink-0" />
                {downloadingId === payment.id ? "Preparing..." : "Download"}
              </Button>
            ) : (
              <span className="text-sm text-muted-foreground">Receipt unavailable</span>
            )}
          </div>
        </div>
      ))}
    </div>
    </>
  )
}

export default function MemberPaymentPage() {
  const { profile, payments, isLoading, error } = useMemberProfile()
  const [downloadingId, setDownloadingId] = useState<string | null>(null)

  const handleDownload = async (payment: MemberPaymentRecord) => {
    if (!profile) return
    setDownloadingId(payment.id)
    try {
      const receipt = buildPaymentReceipt(profile, payment)
      await downloadPaymentReceiptPdf(receipt, receipt.receiptNumber)
      toast.success("Payment receipt downloaded")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download receipt")
    } finally {
      setDownloadingId(null)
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
        {error ?? "Unable to load payment information."}
      </div>
    )
  }

  const pendingPayments = payments.filter(
    (p) => p.paymentStatus === "pending" || p.paymentStatus === "pending_verification"
  )
  const historyPayments = [...payments].sort((a, b) => {
    const aPending =
      a.paymentStatus === "pending" || a.paymentStatus === "pending_verification"
        ? 0
        : 1
    const bPending =
      b.paymentStatus === "pending" || b.paymentStatus === "pending_verification"
        ? 0
        : 1
    if (aPending !== bPending) return aPending - bPending
    return new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime()
  })
  const verifiedPayments = payments.filter((p) => p.paymentStatus === "verified")
  const totalPaid = verifiedPayments.reduce((sum, p) => sum + p.amount, 0)

  const daysUntilExpiry = profile.expiryDate
    ? getDaysUntilExpiry(profile.expiryDate)
    : null

  const expiryDisplay = profile.isLifetime
    ? "No expiry"
    : profile.expiryDate
    ? formatMemberDateShort(profile.expiryDate)
    : "—"

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Payment"
        description="View membership payments, download receipts, and renew your membership."
        actions={
          !profile.isLifetime ? (
            <Button asChild>
              <Link href="/member/renew">
                <RefreshCw className="mr-2 h-4 w-4" />
                Renew Membership
              </Link>
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PortalStatCard
          title="Membership Status"
          value={capitalize(profile.status)}
          icon={CheckCircle}
          iconClassName="bg-emerald-500/10 text-emerald-600"
        />
        <PortalStatCard
          title="Expiry Date"
          value={expiryDisplay}
          icon={Calendar}
          iconClassName="bg-sky-500/10 text-sky-600"
        />
        <PortalStatCard
          title="Pending Payments"
          value={pendingPayments.length}
          icon={Clock}
          iconClassName="bg-amber-500/10 text-amber-600"
        />
        <PortalStatCard
          title="Total Paid"
          value={`RM${totalPaid.toLocaleString()}`}
          icon={DollarSign}
          iconClassName="bg-emerald-500/10 text-emerald-600"
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="space-y-3">
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Current Membership
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{profile.membershipLabel}</Badge>
                <StatusBadge status={profile.status} />
              </div>
              <p className="text-sm text-muted-foreground">
                {profile.membershipType === "fellowship"
                  ? "You have fellowship membership with no expiry date."
                  : profile.isLifetime
                  ? "You have lifetime membership with no expiry date."
                  : profile.expiryDate
                  ? `Your membership expires on ${formatMemberDateShort(profile.expiryDate)}.`
                  : "Your membership expiry date is not available yet."}
              </p>
            </div>

            {!profile.isLifetime && (
              <div className="flex items-center gap-4">
                {daysUntilExpiry !== null && (
                  <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
                    <p className="text-2xl font-bold text-primary">
                      {daysUntilExpiry}
                    </p>
                    <p className="text-xs text-muted-foreground">days remaining</p>
                  </div>
                )}
                <Button asChild>
                  <Link href="/member/renew">
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Renew Membership
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-sm text-muted-foreground">Membership Type</p>
              <p className="mt-1 font-semibold">{profile.membershipLabel}</p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-sm text-muted-foreground">Status</p>
              <p className="mt-1 font-semibold capitalize">{profile.status}</p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-sm text-muted-foreground">Member Since</p>
              <p className="mt-1 font-semibold">
                {formatMemberDateShort(profile.joinDate)}
              </p>
            </div>
            <div className="rounded-lg border bg-muted/30 p-4">
              <p className="text-sm text-muted-foreground">Expires On</p>
              <p className="mt-1 font-semibold">{expiryDisplay}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="history" className="space-y-4">
        <TabsList>
          <TabsTrigger value="history" className="gap-2">
            <CreditCard className="h-4 w-4" />
            Payment History
          </TabsTrigger>
          <TabsTrigger value="pending" className="gap-2">
            <Clock className="h-4 w-4" />
            Pending ({pendingPayments.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="history">
          <Card>
            <CardContent className="pt-6">
              <PaymentTable
                payments={historyPayments}
                onDownload={handleDownload}
                downloadingId={downloadingId}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pending">
          <Card>
            <CardContent className="pt-6">
              {pendingPayments.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <CheckCircle className="mx-auto h-12 w-12 text-muted-foreground/50" />
                  <p className="mt-4">No pending payments</p>
                </div>
              ) : (
                <PaymentTable
                  payments={pendingPayments}
                  onDownload={handleDownload}
                  downloadingId={downloadingId}
                />
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
