import type { MemberPaymentRecord, MemberProfile } from "@/lib/member-profile"
import {
  DEFAULT_TREASURER_SIGNATURE_URL,
  buildOfficialReceiptNumber,
  getDefaultReceiptTemplate,
  type ReceiptTemplateData,
} from "@/lib/receipt-template-shared"
import { getMembershipShortLabel } from "@/lib/membership-config"
import { formatIsoDate } from "@/lib/date-format"

export type PaymentReceiptData = {
  receiptNumber: string
  memberName: string
  memberId: string
  icPassport: string
  email: string
  phone: string
  organisation: string
  description: string
  membershipLabel: string
  membershipType?: string
  amount: number
  paymentDate: string
  paymentDateIso?: string
  paymentMethod: string
  status: string
}

function formatInvoiceDate(dateString?: string | null) {
  return formatIsoDate(dateString)
}

function formatAmount(amount: number) {
  return amount.toFixed(2)
}

function membershipLine(data: PaymentReceiptData) {
  const short = data.membershipType
    ? getMembershipShortLabel(data.membershipType)
    : data.membershipLabel.replace(/ Membership.*$/i, "").replace(/ \(Annual\)/i, "")
  return `PECAMP Membership (${short.toUpperCase()})`
}

export function buildPaymentReceipt(
  profile: MemberProfile,
  payment: MemberPaymentRecord
): PaymentReceiptData {
  const paymentDateIso = String(
    payment.paymentVerifiedDate ?? payment.paymentDate ?? ""
  )
  return {
    receiptNumber: buildOfficialReceiptNumber(
      profile.memberId,
      paymentDateIso,
      payment.referenceId
    ),
    memberName: profile.fullName,
    memberId: profile.memberId ?? "—",
    icPassport: profile.icPassport,
    email: profile.email,
    phone: profile.phone,
    organisation: profile.company,
    description: membershipLine({
      receiptNumber: "",
      memberName: profile.fullName,
      memberId: profile.memberId ?? "—",
      icPassport: profile.icPassport,
      email: profile.email,
      phone: profile.phone,
      organisation: profile.company,
      description: "",
      membershipLabel: payment.membershipLabel,
      membershipType: profile.membershipType,
      amount: payment.amount,
      paymentDate: paymentDateIso,
      paymentMethod: payment.paymentMethodLabel || "Bank transfer",
      status: payment.paymentStatusLabel,
    }),
    membershipLabel: payment.membershipLabel,
    membershipType: profile.membershipType,
    amount: payment.amount,
    paymentDate: formatInvoiceDate(paymentDateIso),
    paymentDateIso,
    paymentMethod: payment.paymentMethodLabel || "Bank transfer",
    status: payment.paymentStatusLabel,
  }
}

const RECEIPT_BLUE = "#1155CC"
const RECEIPT_SIDEBAR = "#CFE2F3"
const RECEIPT_GREEN = "#D9EAD3"
const RECEIPT_LINE = "#BFBFBF"
const PDF_SCALE = 2

function pt(value: number) {
  return value * PDF_SCALE
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
) {
  const words = text.split(" ")
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (context.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : [""]
}

function drawWrapped(
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const lines = wrapText(context, text, maxWidth)
  lines.forEach((line, index) => {
    context.fillText(line, x, y + index * lineHeight)
  })
  return lines.length * lineHeight
}

function loadHtmlImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Failed to load ${src}`))
    image.src = src
  })
}

async function loadImage(src: string) {
  if (src.startsWith("/api/")) {
    const response = await fetch(src, {
      credentials: "include",
      cache: "no-store",
    })
    if (!response.ok) {
      throw new Error(`Failed to load ${src}`)
    }
    const blob = await response.blob()
    const objectUrl = URL.createObjectURL(blob)
    try {
      return await loadHtmlImage(objectUrl)
    } finally {
      URL.revokeObjectURL(objectUrl)
    }
  }

  return loadHtmlImage(src)
}

function drawContainedImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const scale = Math.min(width / image.width, height / image.height)
  const drawWidth = image.width * scale
  const drawHeight = image.height * scale
  context.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  )
}

function paidAmountLabel(amount: number) {
  return Number.isInteger(amount) ? String(amount) : formatAmount(amount)
}

async function renderPaymentReceiptCanvas(
  data: PaymentReceiptData,
  template: ReceiptTemplateData = getDefaultReceiptTemplate()
) {
  const width = Math.round(pt(595.32))
  const height = Math.round(pt(841.92))
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Unable to prepare receipt")

  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, width, height)

  const invoiceDate = formatInvoiceDate(data.paymentDateIso || data.paymentDate)
  const amount = formatAmount(data.amount)
  const paidAmount = paidAmountLabel(data.amount)

  context.fillStyle = RECEIPT_BLUE
  context.fillRect(pt(14.8), pt(110.3), pt(158), pt(87.6))
  context.fillStyle = RECEIPT_SIDEBAR
  context.fillRect(pt(14.8), pt(197.8), pt(158), pt(495.4))

  context.fillStyle = "#ffffff"
  context.font = `700 ${pt(20.6)}px Arial, sans-serif`
  context.textAlign = "left"
  context.fillText(template.title || "RECEIPT", pt(29.3), pt(168))

  try {
    const logo = await loadImage("/pecamp-logo.png")
    drawContainedImage(context, logo, pt(29.3), pt(214), pt(121), pt(51))
  } catch {
    // Keep the sidebar even if the logo cannot be loaded.
  }

  context.fillStyle = "#222222"
  context.font = `${pt(7)}px Arial, sans-serif`
  let sidebarY = pt(297)
  context.fillText(
    `No. Pendaftaran: ${template.registrationNumber}`,
    pt(27.4),
    sidebarY
  )
  sidebarY += pt(14)
  sidebarY += drawWrapped(
    context,
    template.malayName || template.englishName,
    pt(27.4),
    sidebarY,
    pt(132),
    pt(13.8)
  )
  sidebarY += pt(4)
  sidebarY += drawWrapped(
    context,
    template.address,
    pt(27.4),
    sidebarY,
    pt(132),
    pt(13.8)
  )
  sidebarY += pt(6)
  context.fillText(template.email, pt(27.4), sidebarY)
  sidebarY += pt(15)
  context.fillText(template.website, pt(27.4), sidebarY)

  context.fillStyle = "#111111"
  context.font = `700 ${pt(7.8)}px Arial, sans-serif`
  context.textAlign = "right"
  context.fillText(invoiceDate, pt(565.7), pt(208))
  const receiptNo = `RECEIPT NO:${data.receiptNumber}`
  context.fillText(receiptNo, pt(565.7), pt(238))
  const receiptNoWidth = context.measureText(receiptNo).width
  context.strokeStyle = RECEIPT_LINE
  context.lineWidth = pt(0.9)
  context.beginPath()
  context.moveTo(pt(565.7) - receiptNoWidth, pt(243.3))
  context.lineTo(pt(565.7), pt(243.3))
  context.stroke()
  context.textAlign = "left"

  context.font = `700 ${pt(7.8)}px Arial, sans-serif`
  context.fillText("BILL TO", pt(182.1), pt(297))
  context.font = `${pt(7.8)}px Arial, sans-serif`
  let billY = pt(311)
  const billLines = [
    data.memberName,
    data.organisation,
    data.email,
    data.phone,
  ].filter((line) => line && line !== "—")
  for (const line of billLines) {
    billY += drawWrapped(context, line, pt(182.1), billY, pt(370), pt(14.4))
  }

  const tableX = pt(180.4)
  const tableY = pt(392.1)
  const tableW = pt(385.3)
  const tableHeaderH = pt(15.1)
  const tableBodyH = pt(62.2)
  context.fillStyle = RECEIPT_BLUE
  context.fillRect(tableX, tableY, tableW, tableHeaderH)
  context.fillStyle = "#ffffff"
  context.font = `700 ${pt(7.8)}px Arial, sans-serif`
  context.textAlign = "center"
  context.fillText("DESCRIPTION", pt(285), pt(402.5))
  context.fillText("QTY", pt(416.5), pt(402.5))
  context.fillText("UNIT PRICE", pt(471.5), pt(402.5))
  context.fillText("TOTAL", pt(532.5), pt(402.5))

  context.strokeStyle = RECEIPT_LINE
  context.lineWidth = pt(0.8)
  context.strokeRect(tableX, tableY + tableHeaderH, tableW, tableBodyH)
  const columnXs = [390.2, 443.6, 499.3]
  for (const columnX of columnXs) {
    context.beginPath()
    context.moveTo(pt(columnX), tableY + tableHeaderH)
    context.lineTo(pt(columnX), tableY + tableHeaderH + tableBodyH)
    context.stroke()
  }

  context.fillStyle = "#111111"
  context.font = `${pt(7.8)}px Arial, sans-serif`
  context.textAlign = "left"
  context.fillText(membershipLine(data), pt(182.1), pt(441))
  context.textAlign = "center"
  context.fillText("1", pt(416.5), pt(441))
  context.textAlign = "right"
  context.fillText(amount, pt(493), pt(441))
  context.fillText(amount, pt(558), pt(441))
  context.textAlign = "left"

  context.font = `${pt(7.8)}px Arial, sans-serif`
  context.fillText(`Note: ${template.note}`, pt(182.1), pt(493))

  const totals = [
    ["SUBTOTAL", amount],
    ["DISCOUNT", "0.00"],
    ["SUBTOTAL LESS DISCOUNT", amount],
    ["TAX RATE", "0.00%"],
    ["TOTAL TAX", "0.00"],
    ["SHIPPING/HANDLING", "0.00"],
  ]
  let totalsY = pt(480)
  context.font = `700 ${pt(7)}px Arial, sans-serif`
  for (const [label, value] of totals) {
    context.textAlign = "right"
    context.fillText(label, pt(493), totalsY)
    context.font = `${pt(7.8)}px Arial, sans-serif`
    context.fillText(value, pt(558), totalsY)
    context.strokeStyle = RECEIPT_LINE
    context.beginPath()
    context.moveTo(pt(499.7), totalsY + pt(5))
    context.lineTo(pt(565.7), totalsY + pt(5))
    context.stroke()
    totalsY += pt(16.2)
    context.font = `700 ${pt(7)}px Arial, sans-serif`
  }

  context.strokeStyle = "#111111"
  context.lineWidth = pt(0.8)
  context.beginPath()
  context.moveTo(pt(444), pt(566.2))
  context.lineTo(pt(565.7), pt(566.2))
  context.stroke()

  const paidBoxY = pt(566.1)
  const paidBoxH = pt(28.2)
  const rmBoxX = pt(499.7)
  const rmBoxW = pt(28)
  const amountBoxX = pt(529.5)
  const amountBoxW = pt(36.2)

  context.fillStyle = "#111111"
  context.font = `700 ${pt(10.3)}px Arial, sans-serif`
  context.textAlign = "right"
  context.fillText("Balance Paid", rmBoxX - pt(8), pt(584.5))
  context.fillStyle = RECEIPT_GREEN
  context.fillRect(rmBoxX, paidBoxY, rmBoxW, paidBoxH)
  context.fillRect(amountBoxX, paidBoxY, amountBoxW, paidBoxH)
  context.fillStyle = "#111111"
  context.font = `700 ${pt(10.3)}px Arial, sans-serif`
  context.textAlign = "center"
  context.fillText("RM", rmBoxX + rmBoxW / 2, pt(584.5))
  context.fillText(paidAmount, amountBoxX + amountBoxW / 2, pt(584.5))
  context.strokeStyle = "#111111"
  context.beginPath()
  context.moveTo(rmBoxX, pt(594.3))
  context.lineTo(pt(565.7), pt(594.3))
  context.stroke()
  context.textAlign = "left"

  try {
    const signature = await loadImage(
      template.treasurerSignatureUrl || DEFAULT_TREASURER_SIGNATURE_URL
    )
    drawContainedImage(context, signature, pt(180.4), pt(592), pt(175), pt(42))
  } catch {
    // Keep the treasurer name even if the signature image cannot be loaded.
  }

  context.strokeStyle = "#111111"
  context.beginPath()
  context.moveTo(pt(180.4), pt(636.5))
  context.lineTo(pt(355.6), pt(636.5))
  context.stroke()
  context.font = `${pt(7.8)}px Arial, sans-serif`
  context.fillText(
    `${template.treasurerName.toUpperCase()} (${template.treasurerRole})`,
    pt(182.1),
    pt(648)
  )

  try {
    const stamp = await loadImage("/pecamp-receipt-stamp.png")
    drawContainedImage(context, stamp, pt(378.4), pt(620.8), pt(105.6), pt(103.4))
  } catch {
    // Receipt remains valid without the stamp image.
  }

  return canvas
}

function asciiBytes(value: string) {
  const bytes = new Uint8Array(value.length)
  for (let i = 0; i < value.length; i++) {
    bytes[i] = value.charCodeAt(i) & 0xff
  }
  return bytes
}

function concatBytes(chunks: Uint8Array[]) {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

function canvasToJpeg(canvas: HTMLCanvasElement) {
  return new Promise<Uint8Array>((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error("Failed to export receipt"))
          return
        }
        resolve(new Uint8Array(await blob.arrayBuffer()))
      },
      "image/jpeg",
      0.94
    )
  })
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename.endsWith(".pdf") ? filename : `${filename}.pdf`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export async function fetchReceiptTemplate(): Promise<ReceiptTemplateData> {
  try {
    const res = await fetch("/api/receipts/template", { credentials: "include" })
    if (!res.ok) return getDefaultReceiptTemplate()
    return (await res.json()) as ReceiptTemplateData
  } catch {
    return getDefaultReceiptTemplate()
  }
}

export async function downloadPaymentReceiptPdf(
  data: PaymentReceiptData,
  filename: string,
  template?: ReceiptTemplateData
) {
  const canvas = await renderPaymentReceiptCanvas(
    data,
    template ?? (await fetchReceiptTemplate())
  )
  const jpeg = await canvasToJpeg(canvas)
  const pageWidth = 595
  const pageHeight = 842
  const imageObject = `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`
  const content = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im1 Do Q`
  const objects: (string | Uint8Array)[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R /Resources << /XObject << /Im1 5 0 R >> >> >>`,
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    concatBytes([asciiBytes(imageObject), jpeg, asciiBytes("\nendstream")]),
  ]

  const chunks: Uint8Array[] = [asciiBytes("%PDF-1.4\n")]
  const offsets = [0]
  let position = chunks[0]!.length
  objects.forEach((object, index) => {
    offsets.push(position)
    const prefix = asciiBytes(`${index + 1} 0 obj\n`)
    const body = typeof object === "string" ? asciiBytes(object) : object
    const suffix = asciiBytes("\nendobj\n")
    chunks.push(prefix, body, suffix)
    position += prefix.length + body.length + suffix.length
  })

  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${position}\n%%EOF`
  chunks.push(asciiBytes(xref))

  downloadBlob(new Blob([concatBytes(chunks)], { type: "application/pdf" }), filename)
}
