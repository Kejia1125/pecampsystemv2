export type ApplicationPaymentStatus =
  | "pending"
  | "pending_verification"
  | "verified"
  | "rejected"

export function formatPaymentMethod(method?: string | null) {
  switch (method) {
    case "card":
      return "Credit / Debit Card"
    case "fpx":
      return "FPX Online Banking"
    case "ewallet":
      return "E-Wallet"
    default:
      return null
  }
}

export function formatPaymentStatus(status: string) {
  switch (status) {
    case "pending":
      return "Pending Payment"
    case "pending_verification":
      return "Pending Payment Verification"
    case "verified":
      return "Paid"
    case "rejected":
      return "Rejected"
    default:
      return status
  }
}

export function isUnpaidPaymentStatus(status: string) {
  return status === "pending" || status === "pending_verification"
}

export function formatApprovalStatus(status: string) {
  switch (status) {
    case "pending":
      return "Pending Approval"
    case "approved":
      return "Approved"
    case "rejected":
      return "Rejected"
    default:
      return status
  }
}

export const BANK_PAYMENT_INFO = {
  accountName:
    "Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia (PECAMP)",
  bank: "CIMB Islamic",
  accountNumber: "86-0045116-9",
}
