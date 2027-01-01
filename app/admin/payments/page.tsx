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
import { formatIsoDate } from "@/lib/date-format"
import { Input } from "@/components/ui/input"
import {
  downloadPaymentReceiptPdf,
  type PaymentReceiptData,
} from "@/lib/payment-receipt"
import { buildOfficialReceiptNumber } from "@/lib/receipt-template-shared"
import {
  getDefaultReceiptTemplate,
  type ReceiptTemplateData,
} from "@/lib/receipt-template-shared"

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
  phone?: string
  membershipLabel: string
  membershipType: string
  paymentVerifiedDate?: string
  renewalId?: string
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
  const [templateOpen, setTemplateOpen] = React.useState(false)
  const [templateForm, setTemplateForm] = React.useState<ReceiptTemplateData>(
    getDefaultReceiptTemplate()
  )
  const [isSavingTemplate, setIsSavingTemplate] = React.useState(false)
  const [isUploadingSignature, setIsUploadingSignature] = React.useState(false)
  const treasurerSignatureInputRef = React.useRef<HTMLInputElement>(null)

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
    void fetch("/api/admin/receipts/template")
      .then(async (res) => {
        if (!res.ok) return
        setTemplateForm(await res.json())
      })
      .catch(() => undefined)
  }, [loadPayments])

  const uploadTreasurerSignature = async (file: File) => {
    setIsUploadingSignature(true)
    try {
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/admin/receipts/template/signature", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to upload signature")
      setTemplateForm(data)
      toast.success("Treasurer signature updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload signature")
    } finally {
      setIsUploadingSignature(false)
    }
  }

  const removeTreasurerSignature = async () => {
    setIsUploadingSignature(true)
    try {
      const res = await fetch("/api/admin/receipts/template/signature", {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to remove signature")
      setTemplateForm(data)
      toast.success("Treasurer signature removed")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove signature")
    } finally {
      setIsUploadingSignature(false)
    }
  }

  const saveTemplate = async () => {
    setIsSavingTemplate(true)
    try {
      const res = await fetch("/api/admin/receipts/template", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateForm),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to save receipt template")
      setTemplateForm(data)
      setTemplateOpen(false)
      toast.success("Receipt template updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save receipt template")
    } finally {
      setIsSavingTemplate(false)
    }
  }

  const downloadGeneratedReceipt = async (payment: PaymentRecord) => {
    const receipt: PaymentReceiptData = {
      receiptNumber: buildOfficialReceiptNumber(
        payment.memberId,
        payment.paymentVerifiedDate || payment.applicationDate,
        payment.renewalId || payment.applicationId
      ),
      memberName: payment.memberName,
      memberId: payment.memberId || "—",
      icPassport: payment.icPassport,
      email: payment.email,
      phone: payment.phone || "—",
      organisation: payment.institution || "—",
      description:
        payment.paymentType === "renewal"
          ? `Membership renewal — ${payment.membershipLabel}`
          : `New membership application — ${payment.membershipLabel}`,
      membershipLabel: payment.membershipLabel,
      membershipType: payment.membershipType,
      amount: payment.amount,
      paymentDate: payment.paymentVerifiedDate || payment.applicationDate,
      paymentDateIso: payment.paymentVerifiedDate || payment.applicationDate,
      paymentMethod: "Bank transfer",
      status: payment.paymentStatusLabel,
    }
    try {
      await downloadPaymentReceiptPdf(receipt, receipt.receiptNumber, templateForm)
      toast.success("Payment receipt downloaded")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download receipt")
    }
  }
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

  const formatDate = (dateString: string) => formatIsoDate(dateString)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight">
          Annual Fee Payment History
        </h1>
        <Button variant="outline" onClick={() => setTemplateOpen(true)}>
          Edit receipt template
        </Button>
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
            <CardTitle>All member annual fee payments</CardTitle>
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
                          {payment.paymentStatus === "verified" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => void downloadGeneratedReceipt(payment)}
                            >
                              <Download className="h-4 w-4" />
                            </Button>
                          )}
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
                    {payment.paymentStatus === "verified" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void downloadGeneratedReceipt(payment)}
                      >
                        <Download className="mr-1 h-4 w-4" />
                        Receipt
                      </Button>
                    )}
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

                {selectedPayment.paymentStatus === "verified" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void downloadGeneratedReceipt(selectedPayment)}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    Download generated receipt
                  </Button>
                )}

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
                          View proof of payment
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

      <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit receipt template</DialogTitle>
            <DialogDescription>
              These details appear on generated payment receipts.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            {(
              [
                ["title", "Receipt title"],
                ["englishName", "Society name"],
                ["malayName", "Malay society name"],
                ["registrationNumber", "Registration number"],
                ["address", "Address"],
                ["email", "Email"],
                ["website", "Website"],
                ["note", "Payment note"],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <Label htmlFor={`receipt-${key}`}>{label}</Label>
                <Input
                  id={`receipt-${key}`}
                  value={templateForm[key]}
                  onChange={(event) =>
                    setTemplateForm((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }
                />
              </div>
            ))}
            <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2">
              <p className="sm:col-span-2 text-sm font-medium">Treasurer</p>
              <div className="space-y-1">
                <Label htmlFor="receipt-treasurerName">Treasurer name</Label>
                <Input
                  id="receipt-treasurerName"
                  value={templateForm.treasurerName}
                  onChange={(event) =>
                    setTemplateForm((current) => ({
                      ...current,
                      treasurerName: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="receipt-treasurerRole">Treasurer role</Label>
                <Input
                  id="receipt-treasurerRole"
                  value={templateForm.treasurerRole}
                  onChange={(event) =>
                    setTemplateForm((current) => ({
                      ...current,
                      treasurerRole: event.target.value,
                    }))
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Treasurer signature</Label>
                <p className="text-xs text-muted-foreground">
                  Upload a PNG or JPG signature to appear above the treasurer name.
                </p>
                {templateForm.treasurerSignatureUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`${templateForm.treasurerSignatureUrl}${templateForm.treasurerSignatureUrl.includes("?") ? "&" : "?"}t=${templateForm.updatedAt ?? ""}`}
                    alt="Treasurer signature"
                    className="h-16 rounded-md border bg-white object-contain p-2"
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">No signature uploaded.</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isUploadingSignature}
                    onClick={() => treasurerSignatureInputRef.current?.click()}
                  >
                    {isUploadingSignature ? "Uploading..." : "Upload treasurer signature"}
                  </Button>
                  {templateForm.treasurerSignaturePath ? (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={isUploadingSignature}
                      onClick={() => void removeTreasurerSignature()}
                    >
                      Remove signature
                    </Button>
                  ) : null}
                </div>
                <input
                  ref={treasurerSignatureInputRef}
                  type="file"
                  accept="image/png,image/jpeg"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (file) void uploadTreasurerSignature(file)
                    event.target.value = ""
                  }}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveTemplate()} disabled={isSavingTemplate}>
              {isSavingTemplate ? "Saving..." : "Save template"}
            </Button>
          </DialogFooter>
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
                ? "Confirm that the uploaded proof of payment matches the expected amount."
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
