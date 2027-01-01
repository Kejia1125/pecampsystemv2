export type ReceiptTemplateData = {
  englishName: string
  malayName: string
  registrationNumber: string
  address: string
  email: string
  website: string
  title: string
  treasurerName: string
  treasurerRole: string
  treasurerSignaturePath?: string
  treasurerSignatureUrl?: string | null
  note: string
  updatedAt?: string
}

export const DEFAULT_TREASURER_SIGNATURE_URL = "/pecamp-treasurer-signature.png"

export function getDefaultReceiptTemplate(): ReceiptTemplateData {
  return {
    englishName: "Society of Information Retrieval and Knowledge Management Malaysia",
    malayName: "Persatuan Capaian Maklumat & Pengurusan Pengetahuan (PECAMP) Malaysia",
    registrationNumber: "PPM-004-10-04092007",
    address: "Fakulti Teknologi & Sains Maklumat, Universiti Kebangsaan Malaysia",
    email: "info@pecamp.org",
    website: "http://pecamp.org/main/",
    title: "RECEIPT",
    treasurerName: "PECAMP Treasurer",
    treasurerRole: "Treasurer, PECAMP",
    treasurerSignatureUrl: DEFAULT_TREASURER_SIGNATURE_URL,
    note: "Payment made via bank online transfer",
  }
}

export function buildOfficialReceiptNumber(
  memberId: string | null | undefined,
  dateValue: string | Date | null | undefined,
  fallback: string
) {
  const date = dateValue ? new Date(dateValue) : new Date()
  const year = Number.isNaN(date.getTime())
    ? new Date().getFullYear()
    : date.getFullYear()
  const id = memberId?.trim() && memberId !== "—" ? memberId.trim().toUpperCase() : fallback
  return `PECAMP${year}-${id}`
}
