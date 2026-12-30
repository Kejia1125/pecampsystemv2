import type { RegistrationMembershipType } from "@/lib/membership-config"

export type MembershipCertificateData = {
  memberName: string
  memberId: string
  certificateNumber?: string
  membershipType: RegistrationMembershipType
  title?: string
  certifyLine?: string
  societyLine?: string
  chairName?: string
  chairRole?: string
  secretaryName?: string
  secretaryRole?: string
  chairSignatureSrc?: string
  secretarySignatureSrc?: string
  customChairSignature?: boolean
  customSecretarySignature?: boolean
  templateSrc?: string
  customTemplate?: boolean
}

export const CERTIFICATE_SIGNATORIES = {
  chair: {
    name: "Prof. Ts. Dr. Hjh. Fatimah Dato Ahmad",
    role: "Chair, PECAMP (2021/2023 Session)",
  },
  secretary: {
    name: "Assoc. Prof. Dr. Mas Rina Mustaffa",
    role: "Secretary, PECAMP (2021/2023 Session)",
  },
} as const

export const CERTIFICATE_SOCIETY_LINE =
  "Society of Information Retrieval and Knowledge Management Malaysia"

export const DEFAULT_CERTIFICATE_TEMPLATE_SRC = "/certificates/fellow-original.png"
const ORIGINAL_TITLE = "CERTIFICATE OF FELLOW MEMBERSHIP"
const ORIGINAL_CERTIFY_LINE = "to certify as a fellow with"

export function getCertificateWording(type: RegistrationMembershipType) {
  switch (type) {
    case "fellowship":
      return {
        title: "CERTIFICATE OF FELLOW MEMBERSHIP",
        certifyLine: "to certify as a fellow with",
      }
    case "lifetime":
      return {
        title: "CERTIFICATE OF LIFETIME MEMBERSHIP",
        certifyLine: "to certify as a lifetime member with",
      }
    case "ordinary":
      return {
        title: "CERTIFICATE OF ORDINARY MEMBERSHIP",
        certifyLine: "to certify as an ordinary member with",
      }
    case "student":
      return {
        title: "CERTIFICATE OF STUDENT MEMBERSHIP",
        certifyLine: "to certify as a student member with",
      }
    case "organisation":
      return {
        title: "CERTIFICATE OF ORGANISATION MEMBERSHIP",
        certifyLine: "to certify as an organisation member with",
      }
  }
}

export function buildCertificateData(input: {
  memberName: string
  memberId: string
  certificateNumber?: string | null
  membershipType: RegistrationMembershipType
  title?: string | null
  certifyLine?: string | null
  societyLine?: string | null
  chairName?: string | null
  chairRole?: string | null
  secretaryName?: string | null
  secretaryRole?: string | null
  chairSignatureSrc?: string | null
  secretarySignatureSrc?: string | null
  customChairSignature?: boolean | null
  customSecretarySignature?: boolean | null
  templateSrc?: string | null
  customTemplate?: boolean | null
}): MembershipCertificateData {
  const wording = getCertificateWording(input.membershipType)
  return {
    memberName: input.memberName,
    memberId: input.memberId,
    certificateNumber: input.certificateNumber?.trim() || input.memberId,
    membershipType: input.membershipType,
    title: input.title?.trim() || wording.title,
    certifyLine: input.certifyLine?.trim() || wording.certifyLine,
    societyLine: input.societyLine?.trim() || CERTIFICATE_SOCIETY_LINE,
    chairName: input.chairName?.trim() || CERTIFICATE_SIGNATORIES.chair.name,
    chairRole: input.chairRole?.trim() || CERTIFICATE_SIGNATORIES.chair.role,
    secretaryName:
      input.secretaryName?.trim() || CERTIFICATE_SIGNATORIES.secretary.name,
    secretaryRole:
      input.secretaryRole?.trim() || CERTIFICATE_SIGNATORIES.secretary.role,
    chairSignatureSrc: input.chairSignatureSrc?.trim() || "",
    secretarySignatureSrc: input.secretarySignatureSrc?.trim() || "",
    customChairSignature: Boolean(input.customChairSignature),
    customSecretarySignature: Boolean(input.customSecretarySignature),
    templateSrc: input.templateSrc?.trim() || DEFAULT_CERTIFICATE_TEMPLATE_SRC,
    customTemplate: Boolean(input.customTemplate),
  }
}

const CERTIFICATE_FONTS = {
  title: '103px "Times New Roman", Times, serif',
  presented: 'italic 78px "Times New Roman", Times, serif',
  certify: 'italic 69px "Times New Roman", Times, serif',
  name: "bold 81px Arial, Helvetica, sans-serif",
  memberId: "bold 83px Arial, Helvetica, sans-serif",
  certificateId: "42px Arial, Helvetica, sans-serif",
  society: "69px Calibri, Carlito, sans-serif",
  signatoryName: 'bold 50px "Times New Roman", Times, serif',
  signatoryRole: '47px "Times New Roman", Times, serif',
} as const

let certificateFontsReady: Promise<void> | null = null

function ensureCertificateFonts() {
  if (!certificateFontsReady) {
    certificateFontsReady = (async () => {
      if (typeof document === "undefined" || !document.fonts) return
      await Promise.all([
        document.fonts.load(CERTIFICATE_FONTS.title),
        document.fonts.load(CERTIFICATE_FONTS.presented),
        document.fonts.load(CERTIFICATE_FONTS.certify),
        document.fonts.load(CERTIFICATE_FONTS.name),
        document.fonts.load(CERTIFICATE_FONTS.memberId),
        document.fonts.load(CERTIFICATE_FONTS.certificateId),
        document.fonts.load(CERTIFICATE_FONTS.society),
        document.fonts.load(CERTIFICATE_FONTS.signatoryName),
        document.fonts.load(CERTIFICATE_FONTS.signatoryRole),
      ])
    })()
  }
  return certificateFontsReady
}

function drawSignatureLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  width: number
) {
  ctx.fillStyle = "#84d3f3"
  ctx.fillRect(x, 1648, width, 8)
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const scale = Math.min(width / image.width, height / image.height)
  const drawWidth = image.width * scale
  const drawHeight = image.height * scale
  ctx.drawImage(
    image,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight
  )
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Failed to load ${src}`))
    image.src = src
  })
}

function cover(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number
) {
  ctx.fillStyle = "#ffffff"
  ctx.fillRect(x, y, width, height)
}

function drawCentered(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number
) {
  if (ctx.measureText(text).width > maxWidth) {
    ctx.fillText(text, x, y, maxWidth)
    return
  }
  ctx.fillText(text, x, y)
}

export async function renderMembershipCertificateCanvas(
  raw: MembershipCertificateData
) {
  const data = buildCertificateData(raw)
  await ensureCertificateFonts()
  const template = await loadImage(data.templateSrc || DEFAULT_CERTIFICATE_TEMPLATE_SRC)
  const canvas = document.createElement("canvas")
  canvas.width = template.width
  canvas.height = template.height
  const ctx = canvas.getContext("2d")
  if (!ctx) throw new Error("Unable to draw the certificate")

  ctx.drawImage(template, 0, 0)
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"

  const centerX = canvas.width / 2

  const redrawMasterText = Boolean(data.customTemplate)

  if (redrawMasterText) {
    cover(ctx, 1080, 710, 590, 100)
    ctx.fillStyle = "#6b7280"
    ctx.font = CERTIFICATE_FONTS.presented
    drawCentered(ctx, "presented to", centerX, 760, 560)
  }

  if (redrawMasterText || data.title !== ORIGINAL_TITLE) {
    cover(ctx, 360, 530, 2030, 130)
    ctx.fillStyle = "#2b2b2b"
    ctx.font = CERTIFICATE_FONTS.title
    drawCentered(ctx, data.title ?? ORIGINAL_TITLE, centerX, 595, 2100)
  }

  cover(ctx, 620, 880, 1510, 115)
  cover(ctx, 540, 1000, 1670, 115)
  cover(ctx, 540, 1118, 1670, 62)

  ctx.fillStyle = "#252525"
  ctx.font = CERTIFICATE_FONTS.name
  drawCentered(ctx, data.memberName.toUpperCase(), centerX, 935, 1600)
  ctx.font = CERTIFICATE_FONTS.memberId
  drawCentered(ctx, `(${data.memberId})`, centerX, 1058, 1600)
  ctx.fillStyle = "#4b5563"
  ctx.font = CERTIFICATE_FONTS.certificateId
  drawCentered(
    ctx,
    `Certificate ID: ${data.certificateNumber || data.memberId}`,
    centerX,
    1146,
    1600
  )

  if (
    redrawMasterText ||
    data.certifyLine !== ORIGINAL_CERTIFY_LINE ||
    data.societyLine !== CERTIFICATE_SOCIETY_LINE
  ) {
    cover(ctx, 320, 1190, 2110, 185)
    ctx.fillStyle = "#6b7280"
    ctx.font = CERTIFICATE_FONTS.certify
    drawCentered(ctx, data.certifyLine ?? ORIGINAL_CERTIFY_LINE, centerX, 1235, 1700)
    ctx.fillStyle = "#4b5563"
    ctx.font = CERTIFICATE_FONTS.society
    drawCentered(
      ctx,
      data.societyLine ?? CERTIFICATE_SOCIETY_LINE,
      centerX,
      1333,
      2100
    )
  }

  const chairNameChanged = data.chairName !== CERTIFICATE_SIGNATORIES.chair.name
  const secretaryNameChanged =
    data.secretaryName !== CERTIFICATE_SIGNATORIES.secretary.name
  const chairChanged =
    redrawMasterText ||
    chairNameChanged ||
    data.chairRole !== CERTIFICATE_SIGNATORIES.chair.role
  const secretaryChanged =
    redrawMasterText ||
    secretaryNameChanged ||
    data.secretaryRole !== CERTIFICATE_SIGNATORIES.secretary.role
  const redrawChairSignature =
    redrawMasterText || Boolean(data.customChairSignature) || chairNameChanged
  const redrawSecretarySignature =
    redrawMasterText ||
    Boolean(data.customSecretarySignature) ||
    secretaryNameChanged

  if (redrawChairSignature) {
    cover(ctx, 250, 1485, 900, 205)
    if (data.chairSignatureSrc) {
      try {
        const signature = await loadImage(data.chairSignatureSrc)
        drawContainedImage(ctx, signature, 360, 1495, 700, 145)
      } catch {
        // Leave the signature area blank if the uploaded image cannot be loaded.
      }
    }
    drawSignatureLine(ctx, 263, 862)
  }

  if (redrawSecretarySignature) {
    cover(ctx, 1560, 1455, 910, 230)
    if (data.secretarySignatureSrc) {
      try {
        const signature = await loadImage(data.secretarySignatureSrc)
        drawContainedImage(ctx, signature, 1680, 1495, 700, 145)
      } catch {
        // Leave the signature area blank if the uploaded image cannot be loaded.
      }
    }
    drawSignatureLine(ctx, 1583, 862)
  }

  if (chairChanged) {
    cover(ctx, 250, 1690, 900, 130)
    ctx.fillStyle = "#1f1f1f"
    ctx.font = CERTIFICATE_FONTS.signatoryName
    drawCentered(ctx, data.chairName ?? "", 700, 1717, 900)
    ctx.font = CERTIFICATE_FONTS.signatoryRole
    drawCentered(ctx, data.chairRole ?? "", 700, 1788, 900)
  }

  if (secretaryChanged) {
    cover(ctx, 1550, 1684, 950, 136)
    ctx.fillStyle = "#1f1f1f"
    ctx.font = CERTIFICATE_FONTS.signatoryName
    drawCentered(ctx, data.secretaryName ?? "", 2020, 1717, 920)
    ctx.font = CERTIFICATE_FONTS.signatoryRole
    drawCentered(ctx, data.secretaryRole ?? "", 2020, 1788, 920)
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
          reject(new Error("Failed to export certificate image"))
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
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function certificateFilename(filename: string, extension: ".pdf" | ".png") {
  return filename.toLowerCase().endsWith(extension) ? filename : `${filename}${extension}`
}

export async function downloadMembershipCertificatePng(
  data: MembershipCertificateData,
  filename: string
) {
  const canvas = await renderMembershipCertificateCanvas(data)
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (!result) {
        reject(new Error("Failed to export certificate image"))
        return
      }
      resolve(result)
    }, "image/png")
  })
  downloadBlob(blob, certificateFilename(filename, ".png"))
}

export async function downloadMembershipCertificatePdf(
  data: MembershipCertificateData,
  filename: string
) {
  const canvas = await renderMembershipCertificateCanvas(data)
  const jpeg = await canvasToJpeg(canvas)
  const pageWidth = 792
  const pageHeight = 612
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

  downloadBlob(
    new Blob([concatBytes(chunks)], { type: "application/pdf" }),
    certificateFilename(filename, ".pdf")
  )
}
