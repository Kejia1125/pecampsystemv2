export type ReportExportPayload = {
  title: string
  dateRange: string
  generatedAt: string
  columns: { key: string; label: string }[]
  rows: Record<string, string | number>[]
  summary: { label: string; value: string | number }[]
}

const LETTERHEAD = {
  englishName: "Society of Information Retrieval and Knowledge Management Malaysia",
  malayName: "Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia (PECAMP)",
  ros: "PPM-004-10-04092007",
  website: "www.pecamp.org",
  email: "info@pecamp.org",
  logoPath: "/pecamp-logo.png",
}

type LogoAsset = {
  png: Uint8Array
  jpeg: Uint8Array
  width: number
  height: number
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

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function cellValue(value: string | number | undefined) {
  if (value === undefined || value === null) return ""
  return String(value)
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

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error("Failed to load PECAMP logo"))
    image.src = src
  })
}

async function loadLogoAsset(): Promise<LogoAsset | null> {
  try {
    const response = await fetch(LETTERHEAD.logoPath)
    if (!response.ok) return null
    const png = new Uint8Array(await response.arrayBuffer())
    const image = await loadImage(LETTERHEAD.logoPath)
    const canvas = document.createElement("canvas")
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext("2d")
    if (!context) return null
    context.fillStyle = "#ffffff"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0)
    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.92)
    )
    if (!jpegBlob) return null
    return {
      png,
      jpeg: new Uint8Array(await jpegBlob.arrayBuffer()),
      width: image.naturalWidth,
      height: image.naturalHeight,
    }
  } catch {
    return null
  }
}

function crc32(data: Uint8Array) {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i]!
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
    }
  }
  return (crc ^ 0xffffffff) >>> 0
}

function zipStore(files: { name: string; data: Uint8Array }[]) {
  const encoder = new TextEncoder()
  const locals: Uint8Array[] = []
  const centrals: Uint8Array[] = []
  let offset = 0

  for (const file of files) {
    const nameBytes = encoder.encode(file.name)
    const crc = crc32(file.data)
    const local = new Uint8Array(30 + nameBytes.length)
    const localView = new DataView(local.buffer)
    localView.setUint32(0, 0x04034b50, true)
    localView.setUint16(4, 20, true)
    localView.setUint16(8, 0, true)
    localView.setUint32(14, crc, true)
    localView.setUint32(18, file.data.length, true)
    localView.setUint32(22, file.data.length, true)
    localView.setUint16(26, nameBytes.length, true)
    local.set(nameBytes, 30)
    locals.push(local, file.data)

    const central = new Uint8Array(46 + nameBytes.length)
    const centralView = new DataView(central.buffer)
    centralView.setUint32(0, 0x02014b50, true)
    centralView.setUint16(4, 20, true)
    centralView.setUint16(6, 20, true)
    centralView.setUint32(16, crc, true)
    centralView.setUint32(20, file.data.length, true)
    centralView.setUint32(24, file.data.length, true)
    centralView.setUint16(28, nameBytes.length, true)
    centralView.setUint32(42, offset, true)
    central.set(nameBytes, 46)
    centrals.push(central)
    offset += local.length + file.data.length
  }

  const centralSize = centrals.reduce((sum, chunk) => sum + chunk.length, 0)
  const end = new Uint8Array(22)
  const endView = new DataView(end.buffer)
  endView.setUint32(0, 0x06054b50, true)
  endView.setUint16(8, files.length, true)
  endView.setUint16(10, files.length, true)
  endView.setUint32(12, centralSize, true)
  endView.setUint32(16, offset, true)

  return concatBytes([...locals, ...centrals, end])
}

function columnLetter(index: number) {
  let value = index + 1
  let label = ""
  while (value > 0) {
    const remainder = (value - 1) % 26
    label = String.fromCharCode(65 + remainder) + label
    value = Math.floor((value - 1) / 26)
  }
  return label
}

function excelCell(ref: string, value: string, style?: number) {
  const styleAttr = style ? ` s="${style}"` : ""
  return `<c r="${ref}"${styleAttr} t="inlineStr"><is><t>${escapeXml(value)}</t></is></c>`
}

function excelNumberCell(ref: string, value: string, style?: number) {
  const styleAttr = style ? ` s="${style}"` : ""
  return `<c r="${ref}"${styleAttr}><v>${escapeXml(value)}</v></c>`
}

function excelRow(rowNumber: number, cells: string[], height?: number) {
  const heightAttr = height ? ` ht="${height}" customHeight="1"` : ""
  return `<row r="${rowNumber}"${heightAttr}>${cells.join("")}</row>`
}

function drawingXml(widthEmu: number, heightEmu: number) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  <xdr:oneCellAnchor>
    <xdr:from><xdr:col>0</xdr:col><xdr:colOff>80000</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>60000</xdr:rowOff></xdr:from>
    <xdr:ext cx="${widthEmu}" cy="${heightEmu}"/>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="1" name="PECAMP Logo"/>
        <xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/>
        <a:stretch><a:fillRect/></a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:xfrm>
          <a:off x="0" y="0"/>
          <a:ext cx="${widthEmu}" cy="${heightEmu}"/>
        </a:xfrm>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:oneCellAnchor>
</xdr:wsDr>`
}

function worksheetXml(
  rows: string[],
  columnCount: number,
  includeDrawing: boolean
) {
  const cols = Array.from({ length: Math.max(columnCount, 4) }, (_, index) => {
    const width = index === 0 ? 22 : 20
    return `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`
  }).join("")

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews><sheetView workbookViewId="0"/></sheetViews>
  <sheetFormatPr defaultRowHeight="16"/>
  <cols>${cols}</cols>
  <sheetData>
    ${rows.join("")}
  </sheetData>
  ${includeDrawing ? `<drawing r:id="rId1"/>` : ""}
</worksheet>`
}

function letterheadRows(startLogoRow: boolean) {
  const rows = [
    excelRow(1, [excelCell("A1", "")], startLogoRow ? 62 : undefined),
    excelRow(2, [excelCell("C2", LETTERHEAD.englishName, 1)]),
    excelRow(3, [excelCell("C3", LETTERHEAD.malayName, 2)]),
    excelRow(4, [
      excelCell(
        "C4",
        `ROS Registration Number: ${LETTERHEAD.ros}  |  ${LETTERHEAD.website}  |  ${LETTERHEAD.email}`,
        2
      ),
    ]),
    excelRow(5, [excelCell("A5", "")]),
  ]
  return rows
}

export async function exportReportExcel(
  report: ReportExportPayload,
  filename: string
) {
  const logo = await loadLogoAsset()
  const encoder = new TextEncoder()
  const includeDrawing = Boolean(logo)

  const summaryRows = [
    ...letterheadRows(true),
    excelRow(6, [excelCell("A6", report.title, 1)]),
    excelRow(7, [excelCell("A7", `Date range: ${report.dateRange}`)]),
    excelRow(8, [excelCell("A8", `Generated: ${report.generatedAt}`)]),
    excelRow(9, [excelCell("A9", "")]),
    ...report.summary.map((item, index) =>
      excelRow(10 + index, [
        excelCell(`A${10 + index}`, item.label, 3),
        excelCell(`B${10 + index}`, String(item.value)),
      ])
    ),
  ]

  const headerRowNumber = 6
  const reportRows = [
    ...letterheadRows(true),
    excelRow(headerRowNumber, [excelCell(`A${headerRowNumber}`, report.title, 1)]),
    excelRow(headerRowNumber + 1, [
      excelCell(`A${headerRowNumber + 1}`, `Date range: ${report.dateRange}`),
    ]),
    excelRow(headerRowNumber + 2, [
      excelCell(`A${headerRowNumber + 2}`, `Generated: ${report.generatedAt}`),
    ]),
    excelRow(headerRowNumber + 3, [excelCell(`A${headerRowNumber + 3}`, "")]),
    excelRow(
      headerRowNumber + 4,
      report.columns.map((column, index) =>
        excelCell(`${columnLetter(index)}${headerRowNumber + 4}`, column.label, 4)
      )
    ),
    ...report.rows.map((row, rowIndex) => {
      const excelRowNumber = headerRowNumber + 5 + rowIndex
      return excelRow(
        excelRowNumber,
        report.columns.map((column, columnIndex) => {
          const value = cellValue(row[column.key])
          const ref = `${columnLetter(columnIndex)}${excelRowNumber}`
          const isNumber =
            value !== "" &&
            !Number.isNaN(Number(value)) &&
            /^-?\d+(\.\d+)?$/.test(value)
          return isNumber ? excelNumberCell(ref, value) : excelCell(ref, value)
        })
      )
    }),
  ]

  const logoWidthEmu = 2194560
  const logoHeightEmu = Math.round((logoWidthEmu * 336) / 931)
  const files: { name: string; data: Uint8Array }[] = [
    {
      name: "[Content_Types].xml",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${
    includeDrawing
      ? `<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
  <Override PartName="/xl/drawings/drawing2.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
      : ""
  }
</Types>`),
    },
    {
      name: "_rels/.rels",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
    },
    {
      name: "xl/workbook.xml",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Summary" sheetId="1" r:id="rId1"/>
    <sheet name="Report" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`),
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
    },
    {
      name: "xl/styles.xml",
      data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="5">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF1F4E79"/><name val="Calibri"/></font>
    <font><sz val="10"/><color rgb="FF343A40"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF76C046"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="1"><border/></borders>
  <cellStyleXfs count="1"><xf/></cellStyleXfs>
  <cellXfs count="5">
    <xf fontId="0" fillId="0" borderId="0"/>
    <xf fontId="1" fillId="0" borderId="0" applyFont="1"/>
    <xf fontId="2" fillId="0" borderId="0" applyFont="1"/>
    <xf fontId="3" fillId="0" borderId="0" applyFont="1"/>
    <xf fontId="4" fillId="2" borderId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`),
    },
    {
      name: "xl/worksheets/sheet1.xml",
      data: encoder.encode(worksheetXml(summaryRows, 2, includeDrawing)),
    },
    {
      name: "xl/worksheets/sheet2.xml",
      data: encoder.encode(
        worksheetXml(reportRows, report.columns.length, includeDrawing)
      ),
    },
  ]

  if (logo) {
    files.push(
      {
        name: "xl/worksheets/_rels/sheet1.xml.rels",
        data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`),
      },
      {
        name: "xl/worksheets/_rels/sheet2.xml.rels",
        data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing2.xml"/>
</Relationships>`),
      },
      {
        name: "xl/drawings/drawing1.xml",
        data: encoder.encode(drawingXml(logoWidthEmu, logoHeightEmu)),
      },
      {
        name: "xl/drawings/drawing2.xml",
        data: encoder.encode(drawingXml(logoWidthEmu, logoHeightEmu)),
      },
      {
        name: "xl/drawings/_rels/drawing1.xml.rels",
        data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/pecamp-logo.png"/>
</Relationships>`),
      },
      {
        name: "xl/drawings/_rels/drawing2.xml.rels",
        data: encoder.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/pecamp-logo.png"/>
</Relationships>`),
      },
      {
        name: "xl/media/pecamp-logo.png",
        data: logo.png,
      }
    )
  }

  const workbook = zipStore(files)
  const outputName = filename.replace(/\.xls$/i, ".xlsx")
  downloadBlob(
    new Blob([workbook], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    outputName.endsWith(".xlsx") ? outputName : `${outputName}.xlsx`
  )
}

function pdfEscape(value: string) {
  return value
    .replace(/[^\x20-\x7E]/g, "?")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
}

function wrapText(value: string, maxChars: number) {
  if (value.length <= maxChars) return [value]
  const words = value.split(/\s+/)
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length > maxChars) {
      if (current) lines.push(current)
      current = word
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : [""]
}

export async function exportReportPdf(
  report: ReportExportPayload,
  filename: string
) {
  const logo = await loadLogoAsset()
  const landscape = report.columns.length > 6
  const pageWidth = landscape ? 842 : 595
  const pageHeight = landscape ? 595 : 842
  const margin = 36
  const footerSpace = 28
  const usableWidth = pageWidth - margin * 2
  const colWidth = usableWidth / Math.max(report.columns.length, 1)
  const maxChars = Math.max(8, Math.floor(colWidth / 5.2))
  const logoWidth = 128
  const logoHeight = logo ? (logoWidth * logo.height) / logo.width : 0

  const pages: string[][] = [[]]
  let y = pageHeight - margin

  const drawLetterhead = () => {
    const page = pages[pages.length - 1]!
    const top = pageHeight - margin
    if (logo) {
      const imageY = top - logoHeight
      page.push(
        `q ${logoWidth.toFixed(2)} 0 0 ${logoHeight.toFixed(2)} ${margin} ${imageY.toFixed(2)} cm /Im1 Do Q`
      )
    }
    const textX = logo ? margin + logoWidth + 12 : margin
    page.push(
      `BT /F2 8 Tf 0.12 0.31 0.47 rg ${textX} ${top - 12} Td (${pdfEscape(LETTERHEAD.englishName)}) Tj ET`
    )
    page.push(
      `BT /F1 8 Tf 0.20 0.23 0.25 rg ${textX} ${top - 24} Td (${pdfEscape(LETTERHEAD.malayName)}) Tj ET`
    )
    page.push(
      `BT /F1 8 Tf ${textX} ${top - 36} Td (${pdfEscape(`ROS Registration Number: ${LETTERHEAD.ros}`)}) Tj ET`
    )
    page.push(
      `BT /F1 8 Tf ${textX} ${top - 48} Td (${pdfEscape(`${LETTERHEAD.website}  |  ${LETTERHEAD.email}`)}) Tj ET`
    )
    const lineY = top - Math.max(logoHeight, 54) - 8
    page.push(`0.46 0.75 0.27 RG 2 w ${margin} ${lineY} m ${pageWidth - margin} ${lineY} l S`)
    page.push(
      `0.15 0.67 0.88 RG 1 w ${margin} ${lineY - 3} m ${pageWidth - margin} ${lineY - 3} l S`
    )
    page.push("0 0 0 rg 0 0 0 RG")
    y = lineY - 22
  }

  const addLine = (text: string, size = 10, bold = false) => {
    if (y < margin + footerSpace + 16) {
      pages.push([])
      drawLetterhead()
    }
    pages[pages.length - 1]!.push(
      `BT /${bold ? "F2" : "F1"} ${size} Tf ${margin} ${y} Td (${pdfEscape(text)}) Tj ET`
    )
    y -= size + 6
  }

  drawLetterhead()
  addLine(report.title, 16, true)
  addLine(`Date range: ${report.dateRange}`, 10)
  addLine(`Generated: ${report.generatedAt}`, 10)
  y -= 6
  for (const item of report.summary) {
    addLine(`${item.label}: ${item.value}`, 10)
  }
  y -= 8

  const drawHeader = () => {
    if (y < margin + footerSpace + 24) {
      pages.push([])
      drawLetterhead()
    }
    pages[pages.length - 1]!.push(
      `0.46 0.75 0.27 rg ${margin} ${y - 4} ${usableWidth} 16 re f`
    )
    report.columns.forEach((column, index) => {
      const x = margin + index * colWidth + 2
      pages[pages.length - 1]!.push(
        `BT /F2 8 Tf 1 1 1 rg ${x} ${y} Td (${pdfEscape(column.label.slice(0, maxChars))}) Tj ET`
      )
    })
    pages[pages.length - 1]!.push("0 0 0 rg")
    y -= 18
  }

  drawHeader()

  if (report.rows.length === 0) {
    addLine("No records found for the selected configuration.", 10)
  }

  report.rows.forEach((row, rowIndex) => {
    const wrapped = report.columns.map((column) =>
      wrapText(cellValue(row[column.key]), maxChars)
    )
    const lineCount = Math.max(...wrapped.map((lines) => lines.length), 1)
    const rowHeight = lineCount * 11 + 6
    if (y - rowHeight < margin + footerSpace) {
      pages.push([])
      drawLetterhead()
      drawHeader()
    }
    if (rowIndex % 2 === 0) {
      pages[pages.length - 1]!.push(
        `0.95 0.97 0.93 rg ${margin} ${y - rowHeight + 10} ${usableWidth} ${rowHeight} re f`
      )
      pages[pages.length - 1]!.push("0 0 0 rg")
    }
    wrapped.forEach((lines, colIndex) => {
      lines.forEach((line, lineIndex) => {
        const x = margin + colIndex * colWidth + 2
        pages[pages.length - 1]!.push(
          `BT /F1 8 Tf ${x} ${y - lineIndex * 11} Td (${pdfEscape(line)}) Tj ET`
        )
      })
    })
    y -= rowHeight
  })

  pages.forEach((commands, index) => {
    commands.push(
      `0.46 0.75 0.27 RG 1 w ${margin} ${margin + 14} m ${pageWidth - margin} ${margin + 14} l S`
    )
    commands.push("0 0 0 RG")
    commands.push(
      `BT /F1 8 Tf 0.20 0.23 0.25 rg ${margin} ${margin} Td (${pdfEscape(`PECAMP  |  ROS ${LETTERHEAD.ros}  |  ${LETTERHEAD.website}`)}) Tj ET`
    )
    commands.push(
      `BT /F1 8 Tf ${pageWidth - margin - 70} ${margin} Td (${pdfEscape(`Page ${index + 1} of ${pages.length}`)}) Tj ET`
    )
    commands.push("0 0 0 rg")
  })

  const objects: (string | Uint8Array)[] = []
  objects.push("<< /Type /Catalog /Pages 2 0 R >>")

  const pageObjectNumbers: number[] = []
  let nextObject = 3
  const font1 = nextObject++
  const font2 = nextObject++
  const imageObject = logo ? nextObject++ : 0

  pages.forEach(() => {
    pageObjectNumbers.push(nextObject)
    nextObject += 2
  })

  objects.push(
    `<< /Type /Pages /Kids [${pageObjectNumbers.map((n) => `${n} 0 R`).join(" ")}] /Count ${pages.length} >>`
  )
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

  if (logo) {
    const imageHeader = `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.jpeg.length} >>\nstream\n`
    objects.push(
      concatBytes([asciiBytes(imageHeader), logo.jpeg, asciiBytes("\nendstream")])
    )
  }

  const xObjectResource = logo ? ` /XObject << /Im1 ${imageObject} 0 R >>` : ""

  pages.forEach((commands, index) => {
    const content = commands.join("\n")
    const pageNumber = pageObjectNumbers[index]!
    const contentNumber = pageNumber + 1
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents ${contentNumber} 0 R /Resources << /Font << /F1 ${font1} 0 R /F2 ${font2} 0 R >>${xObjectResource} >> >>`
    )
    objects.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`)
  })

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

  const xrefStart = position
  let xref = `xref\n0 ${objects.length + 1}\n`
  xref += "0000000000 65535 f \n"
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`
  }
  xref += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  chunks.push(asciiBytes(xref))

  downloadBlob(
    new Blob([concatBytes(chunks)], { type: "application/pdf" }),
    filename.endsWith(".pdf") ? filename : `${filename}.pdf`
  )
}
