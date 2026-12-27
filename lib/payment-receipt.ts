import type { MemberPaymentRecord, MemberProfile } from "@/lib/member-profile"

const LETTERHEAD = {
  englishName: "Society of Information Retrieval and Knowledge Management Malaysia",
  malayName:
    "Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia (PECAMP)",
  ros: "PPM-004-10-04092007",
  website: "www.pecamp.org",
  email: "info@pecamp.org",
  logoPath: "/pecamp-logo.png",
}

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
  amount: number
  paymentDate: string
  paymentMethod: string
  status: string
}

function formatReceiptDate(dateString?: string | null) {
  if (!dateString) return "—"
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function formatMoney(amount: number) {
  return `RM ${amount.toFixed(2)}`
}

export function buildPaymentReceipt(
  profile: MemberProfile,
  payment: MemberPaymentRecord
): PaymentReceiptData {
  const purchase =
    payment.paymentType === "renewal"
      ? "Membership renewal"
      : "New membership application"

  return {
    receiptNumber: payment.receiptNumber,
    memberName: profile.fullName,
    memberId: profile.memberId ?? "—",
    icPassport: profile.icPassport,
    email: profile.email,
    phone: profile.phone,
    organisation: profile.company,
    description: `${purchase} — ${payment.membershipLabel}`,
    membershipLabel: payment.membershipLabel,
    amount: payment.amount,
    paymentDate: formatReceiptDate(
      payment.paymentVerifiedDate ?? payment.paymentDate
    ),
    paymentMethod: payment.paymentMethodLabel || "Bank transfer",
    status: payment.paymentStatusLabel,
  }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("Failed to load PECAMP logo"))
    image.src = src
  })
}

function fitText(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
) {
  if (context.measureText(text).width <= maxWidth) return text
  let value = text
  while (value.length > 1 && context.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1)
  }
  return `${value}…`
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

async function renderPaymentReceiptCanvas(data: PaymentReceiptData) {
  const width = 1240
  const height = 1754
  const canvas = document.createElement("canvas")
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Unable to prepare receipt")

  context.fillStyle = "#ffffff"
  context.fillRect(0, 0, width, height)

  const margin = 72
  let logo: HTMLImageElement | null = null
  try {
    logo = await loadImage(LETTERHEAD.logoPath)
  } catch {
    logo = null
  }

  const logoWidth = 168
  const logoHeight = logo ? (logoWidth * logo.naturalHeight) / logo.naturalWidth : 0
  if (logo) {
    context.drawImage(logo, margin, 64, logoWidth, logoHeight)
  }

  const textX = logo ? margin + logoWidth + 28 : margin
  const textMax = width - margin - textX
  context.fillStyle = "#1f4f78"
  context.font = "700 26px Georgia, 'Times New Roman', serif"
  const englishHeight = drawWrapped(
    context,
    LETTERHEAD.englishName,
    textX,
    88,
    textMax,
    32
  )
  context.fillStyle = "#343a40"
  context.font = "18px Georgia, 'Times New Roman', serif"
  const malayY = 88 + englishHeight + 10
  const malayHeight = drawWrapped(
    context,
    LETTERHEAD.malayName,
    textX,
    malayY,
    textMax,
    24
  )
  context.fillStyle = "#495057"
  context.font = "17px Arial, sans-serif"
  const rosY = malayY + malayHeight + 18
  context.fillText(`ROS Registration Number: ${LETTERHEAD.ros}`, textX, rosY)
  context.fillText(`${LETTERHEAD.website}  |  ${LETTERHEAD.email}`, textX, rosY + 26)

  const lineY = Math.max(logo ? 64 + logoHeight : rosY + 40, rosY + 48)
  context.strokeStyle = "#75c044"
  context.lineWidth = 6
  context.beginPath()
  context.moveTo(margin, lineY)
  context.lineTo(width - margin, lineY)
  context.stroke()
  context.strokeStyle = "#26abdf"
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(margin, lineY + 10)
  context.lineTo(width - margin, lineY + 10)
  context.stroke()

  context.fillStyle = "#1f4f78"
  context.font = "700 42px Georgia, 'Times New Roman', serif"
  context.fillText("OFFICIAL PAYMENT RECEIPT", margin, lineY + 78)

  context.fillStyle = "#212529"
  context.font = "22px Arial, sans-serif"
  context.fillText(`Receipt No.  ${data.receiptNumber}`, margin, lineY + 124)
  context.textAlign = "right"
  context.fillText(`Date  ${data.paymentDate}`, width - margin, lineY + 124)
  context.textAlign = "left"

  const sectionY = lineY + 168
  context.fillStyle = "#f4faf2"
  context.strokeStyle = "#d7ead0"
  context.lineWidth = 2
  context.fillRect(margin, sectionY, width - margin * 2, 292)
  context.strokeRect(margin, sectionY, width - margin * 2, 292)

  context.fillStyle = "#1f4f78"
  context.font = "700 22px Arial, sans-serif"
  context.fillText("Received from", margin + 28, sectionY + 42)

  const details: [string, string][] = [
    ["Name", data.memberName],
    ["Member ID", data.memberId],
    ["IC / Passport", data.icPassport],
    ["Email", data.email],
    ["Phone", data.phone],
    ["Organisation", data.organisation],
  ]
  details.forEach(([label, value], index) => {
    const column = index < 3 ? 0 : 1
    const row = index % 3
    const x = margin + 28 + column * 540
    const y = sectionY + 88 + row * 64
    context.fillStyle = "#6c757d"
    context.font = "16px Arial, sans-serif"
    context.fillText(label, x, y)
    context.fillStyle = "#212529"
    context.font = "700 20px Arial, sans-serif"
    context.fillText(fitText(context, value || "—", 500), x, y + 28)
  })

  const tableY = sectionY + 328
  context.fillStyle = "#1f4f78"
  context.fillRect(margin, tableY, width - margin * 2, 52)
  context.fillStyle = "#ffffff"
  context.font = "700 18px Arial, sans-serif"
  context.fillText("Description", margin + 24, tableY + 33)
  context.textAlign = "right"
  context.fillText("Amount", width - margin - 24, tableY + 33)
  context.textAlign = "left"

  context.fillStyle = "#ffffff"
  context.fillRect(margin, tableY + 52, width - margin * 2, 118)
  context.strokeStyle = "#dee2e6"
  context.strokeRect(margin, tableY, width - margin * 2, 170)
  context.fillStyle = "#212529"
  context.font = "22px Arial, sans-serif"
  drawWrapped(context, data.description, margin + 24, tableY + 96, 760, 30)
  context.font = "700 24px Arial, sans-serif"
  context.textAlign = "right"
  context.fillText(formatMoney(data.amount), width - margin - 24, tableY + 104)
  context.textAlign = "left"

  const metaY = tableY + 210
  const meta: [string, string][] = [
    ["Payment for", data.membershipLabel],
    ["Payment method", data.paymentMethod],
    ["Status", data.status],
  ]
  meta.forEach(([label, value], index) => {
    const y = metaY + index * 58
    context.fillStyle = index % 2 === 0 ? "#f8f9fa" : "#ffffff"
    context.fillRect(margin, y, width - margin * 2, 58)
    context.fillStyle = "#6c757d"
    context.font = "20px Arial, sans-serif"
    context.fillText(label, margin + 24, y + 36)
    context.fillStyle = "#212529"
    context.font = "700 20px Arial, sans-serif"
    context.textAlign = "right"
    context.fillText(value, width - margin - 24, y + 36)
    context.textAlign = "left"
  })

  const totalY = metaY + meta.length * 58 + 28
  context.fillStyle = "#eef8ea"
  context.fillRect(margin, totalY, width - margin * 2, 96)
  context.strokeStyle = "#75c044"
  context.strokeRect(margin, totalY, width - margin * 2, 96)
  context.fillStyle = "#1f4f78"
  context.font = "700 24px Arial, sans-serif"
  context.fillText("Total paid", margin + 24, totalY + 58)
  context.font = "700 36px Arial, sans-serif"
  context.textAlign = "right"
  context.fillText(formatMoney(data.amount), width - margin - 24, totalY + 62)
  context.textAlign = "left"

  context.strokeStyle = "#75c044"
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(margin, height - 120)
  context.lineTo(width - margin, height - 120)
  context.stroke()
  context.fillStyle = "#495057"
  context.font = "18px Arial, sans-serif"
  context.fillText(
    "This is a computer-generated receipt and does not require a signature.",
    margin,
    height - 78
  )
  context.fillText(
    `PECAMP  |  ROS ${LETTERHEAD.ros}  |  ${LETTERHEAD.website}`,
    margin,
    height - 48
  )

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

export async function downloadPaymentReceiptPdf(
  data: PaymentReceiptData,
  filename: string
) {
  const canvas = await renderPaymentReceiptCanvas(data)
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
