"use client"

import * as React from "react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { StatsCard } from "@/components/stats-card"
import { SearchBar } from "@/components/search-bar"
import { matchesMemberSearch } from "@/lib/member-search"
import {
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  Download,
  FileText,
} from "lucide-react"
import { toast } from "sonner"

type PaymentRecord = {
  id: string
  paymentType: "registration" | "renewal"
  memberId?: string | null
  applicationId: string
  memberName: string
  certificateNumber?: string | null
  institution?: string
  icPassport: string
  email: string
  membershipLabel: string
  amount: number
  paymentStatus: string
  paymentStatusLabel: string
  approvalStatus: string
  applicationDate: string
  paymentRemarks?: string
  paymentRejectionReason?: string
  proofOfPayment: {
    originalName: string
    viewUrl: string
    downloadUrl: string
  } | null
}

export default function PaymentMonitoringPage() {
  const [payments, setPayments] = React.useState<PaymentRecord[]>([])
  const [searchTerm, setSearchTerm] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [selectedPayment, setSelectedPayment] = React.useState<PaymentRecord | null>(null)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const [actionOpen, setActionOpen] = React.useState(false)
  const [actionType, setActionType] = React.useState<"verify" | "reject">("verify")
  const [rejectionReason, setRejectionReason] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)

  const loadPayments = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/payments")
      const data = await res.json()
      if (res.ok) setPayments(data)
    } catch {
      toast.error("Failed to load payment records")
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadPayments()
  }, [loadPayments])
  const filteredPayments = payments
    .filter((payment) => {
      const matchesSearch = matchesMemberSearch(searchTerm, {
        name: payment.memberName,
        icPassport: payment.icPassport,
        memberId: payment.memberId,
        applicationId: payment.applicationId,
        certificateNumber: payment.certificateNumber,
        institution: payment.institution,
      })
      const matchesStatus =
        statusFilter === "all" || payment.paymentStatus === statusFilter
      return matchesSearch && matchesStatus
    })
    .sort((a, b) => {
      const aPending =
        a.paymentStatus === "pending" || a.paymentStatus === "pending_verification"
          ? 0
          : 1
      const bPending =
        b.paymentStatus === "pending" || b.paymentStatus === "pending_verification"
          ? 0
          : 1
      if (aPending !== bPending) return aPending - bPending
      return (
        new Date(b.applicationDate).getTime() - new Date(a.applicationDate).getTime()
      )
    })
  const pendingPayments = payments.filter(
    (p) => p.paymentStatus === "pending_verification"
  )
  const verifiedPayments = payments.filter((p) => p.paymentStatus === "verified")
  const rejectedPayments = payments.filter((p) => p.paymentStatus === "rejected")
  const totalRevenue = verifiedPayments.reduce((sum, p) => sum + p.amount, 0)

  const openAction = (payment: PaymentRecord, action: "verify" | "reject") => {
    setSelectedPayment(payment)
    setActionType(action)
    setRejectionReason("")
    setActionOpen(true)
  }

  const handleAction = async () => {
    if (!selectedPayment) return
    if (actionType === "reject" && !rejectionReason.trim()) {
      toast.error("Rejection reason is required")
      return
    }

    const paymentId = selectedPayment.id
    const action = actionType
    const reason = rejectionReason.trim()
    const paymentType = selectedPayment.paymentType
    const previousPayments = payments
    setPayments((current) =>
      current.map((payment) =>
        payment.id === paymentId
          ? {
              ...payment,
              paymentStatus: action === "verify" ? "verified" : "rejected",
              paymentStatusLabel: action === "verify" ? "Paid" : "Rejected",
              paymentRejectionReason: action === "reject" ? reason : payment.paymentRejectionReason,
            }
          : payment
      )
    )
    toast.success(
      action === "verify" ? "Payment verified successfully" : "Payment rejected"
    )
    setActionOpen(false)
    setDetailsOpen(false)
    setSelectedPayment(null)
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          rejectionReason: reason,
          paymentType,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Action failed")

      loadPayments()
    } catch (err) {
      setPayments(previousPayments)
      toast.error(err instanceof Error ? err.message : "Action failed")
    }
  }

  const getStatusBadge = (status: string, label: string) => {
    switch (status) {
      case "pending":
      case "pending_verification":
        return (
          <Badge variant="outline" className="h-auto max-w-full shrink whitespace-normal bg-yellow-500/10 text-yellow-600 border-yellow-500/20">
            <Clock className="mr-1 h-3 w-3 shrink-0" />
            {label}
          </Badge>
        )
      case "verified":
        return (
          <Badge variant="outline" className="h-auto max-w-full shrink whitespace-normal bg-green-500/10 text-green-600 border-green-500/20">
            <CheckCircle className="mr-1 h-3 w-3 shrink-0" />
            {label}
          </Badge>
        )
      case "rejected":
        return (
          <Badge variant="outline" className="h-auto max-w-full shrink whitespace-normal bg-red-500/10 text-red-600 border-red-500/20">
            <XCircle className="mr-1 h-3 w-3 shrink-0" />
            {label}
          </Badge>
        )
      default:
        return <Badge variant="outline">{label}</Badge>
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-MY", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Payment</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatsCard title="Pending Payment Verification" value={pendingPayments.length} icon={Clock} />
        <StatsCard title="Verified Payments" value={verifiedPayments.length} icon={CheckCircle} />
        <StatsCard title="Rejected Payments" value={rejectedPayments.length} icon={XCircle} />
        <StatsCard
          title="Total Verified Revenue"
          value={`RM ${totalRevenue.toLocaleString("en-MY", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          icon={FileText}
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle>Payment Records</CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row">
              <SearchBar
                value={searchTerm}
                onChange={setSearchTerm}
                className="sm:w-[360px]"
              />
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="pending">Pending Payment</SelectItem>
                  <SelectItem value="pending_verification">Pending Payment Verification</SelectItem>
                  <SelectItem value="verified">Verified</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">Loading payments...</div>
          ) : filteredPayments.length === 0 ? (
            payments.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">No payment records found.</div>
            ) : null
          ) : (
            <>
            <div className="hidden xl:block">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[22%] whitespace-normal">Applicant</TableHead>
                    <TableHead className="w-[14%] whitespace-normal">Type</TableHead>
                    <TableHead className="w-[18%] whitespace-normal">Membership</TableHead>
                    <TableHead className="w-[12%] whitespace-normal text-right">Amount</TableHead>
                    <TableHead className="w-[12%] whitespace-normal">Submitted</TableHead>
                    <TableHead className="w-[12%] whitespace-normal">Status</TableHead>
                    <TableHead className="w-[10%] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredPayments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="min-w-0 whitespace-normal break-words align-middle">
                        <p className="font-medium">{payment.memberName}</p>
                        <p className="text-sm text-muted-foreground">{payment.icPassport}</p>
                      </TableCell>
                      <TableCell className="whitespace-normal align-middle">
                        <Badge variant="outline" className="h-auto whitespace-normal">
                          {payment.paymentType === "renewal" ? "Renewal" : "Registration"}
                        </Badge>
                      </TableCell>
                      <TableCell className="min-w-0 whitespace-normal break-words align-middle">
                        {payment.membershipLabel}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold align-middle">
                        RM{payment.amount.toFixed(2)}
                      </TableCell>
                      <TableCell className="whitespace-normal align-middle text-muted-foreground">
                        {formatDate(payment.applicationDate)}
                      </TableCell>
                      <TableCell className="whitespace-normal align-middle">
                        {getStatusBadge(payment.paymentStatus, payment.paymentStatusLabel)}
                      </TableCell>
                      <TableCell className="text-right align-middle">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setSelectedPayment(payment)
                              setDetailsOpen(true)
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {payment.paymentStatus === "pending_verification" && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-green-600"
                                onClick={() => openAction(payment, "verify")}
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-red-600"
                                onClick={() => openAction(payment, "reject")}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="space-y-3 xl:hidden">
              {filteredPayments.map((payment) => (
                <div key={payment.id} className="rounded-xl border p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{payment.memberName}</p>
                      <p className="text-sm text-muted-foreground break-all">{payment.icPassport}</p>
                    </div>
                    {getStatusBadge(payment.paymentStatus, payment.paymentStatusLabel)}
                  </div>
                  <dl className="mt-4 grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
                    <dt className="text-muted-foreground">Type</dt>
                    <dd>{payment.paymentType === "renewal" ? "Renewal" : "Registration"}</dd>
                    <dt className="text-muted-foreground">Membership</dt>
                    <dd className="break-words">{payment.membershipLabel}</dd>
                    <dt className="text-muted-foreground">Amount</dt>
                    <dd className="font-semibold">RM{payment.amount.toFixed(2)}</dd>
                    <dt className="text-muted-foreground">Submitted</dt>
                    <dd>{formatDate(payment.applicationDate)}</dd>
                  </dl>
                  <div className="mt-3 flex flex-wrap justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedPayment(payment)
                        setDetailsOpen(true)
                      }}
                    >
                      <Eye className="mr-1 h-4 w-4" />
                      View
                    </Button>
                    {payment.paymentStatus === "pending_verification" && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-green-600"
                          onClick={() => openAction(payment, "verify")}
                        >
                          <CheckCircle className="mr-1 h-4 w-4" />
                          Verify
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600"
                          onClick={() => openAction(payment, "reject")}
                        >
                          <XCircle className="mr-1 h-4 w-4" />
                          Reject
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
            </>
          )}
          {!isLoading && filteredPayments.length === 0 && payments.length > 0 && (
            <div className="py-12 text-center text-muted-foreground">
              No payments match your search or filter.
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-2xl">
          {selectedPayment && (
            <>
              <DialogHeader>
                <DialogTitle>Payment Details</DialogTitle>
                <DialogDescription>
                  Review payment information and uploaded proof of payment.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-muted-foreground">Applicant</p>
                    <p className="font-medium">{selectedPayment.memberName}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Payment Type</p>
                    <p className="font-medium">
                      {selectedPayment.paymentType === "renewal" ? "Renewal" : "Registration"}
                    </p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Membership</p>
                    <p className="font-medium">{selectedPayment.membershipLabel}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Amount</p>
                    <p className="font-medium">RM{selectedPayment.amount.toFixed(2)}</p>
                  </div>
                </div>

                <div>
                  <p className="text-muted-foreground mb-1">Payment Remarks</p>
                  <p className="rounded-lg border p-3 bg-muted/30">
                    {selectedPayment.paymentRemarks || "No remarks provided."}
                  </p>
                </div>

                {selectedPayment.proofOfPayment && (
                  <div className="space-y-2">
                    <p className="text-muted-foreground">Proof of Payment</p>
                    <p className="font-medium">{selectedPayment.proofOfPayment.originalName}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" asChild>
                        <a
                          href={selectedPayment.proofOfPayment.viewUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Eye className="mr-2 h-4 w-4" />
                          View Receipt
                        </a>
                      </Button>
                      <Button variant="outline" size="sm" asChild>
                        <a href={selectedPayment.proofOfPayment.downloadUrl} download>
                          <Download className="mr-2 h-4 w-4" />
                          Download
                        </a>
                      </Button>
                    </div>
                    {selectedPayment.proofOfPayment.viewUrl.match(/\.(jpg|jpeg|png)$/i) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedPayment.proofOfPayment.viewUrl}
                        alt="Proof of payment"
                        className="mt-2 max-h-64 rounded-lg border object-contain"
                      />
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={actionOpen} onOpenChange={setActionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === "verify" ? "Verify Payment" : "Reject Payment"}
            </DialogTitle>
            <DialogDescription>
              {actionType === "verify"
                ? "Confirm that the uploaded payment receipt matches the expected amount."
                : "Provide a reason for rejecting this payment submission."}
            </DialogDescription>
          </DialogHeader>
          {actionType === "reject" && (
            <div className="space-y-2">
              <Label htmlFor="rejectionReason">
                Rejection Reason <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="rejectionReason"
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Explain why the payment is being rejected..."
                rows={4}
              />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={actionType === "verify" ? "default" : "destructive"}
              onClick={handleAction}
            >
              {actionType === "verify" ? "Verify Payment" : "Reject Payment"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
