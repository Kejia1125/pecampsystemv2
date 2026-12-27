export type ReportSortDirection = "asc" | "desc"

function compareValues(left: string | number, right: string | number) {
  const leftText = String(left ?? "").trim()
  const rightText = String(right ?? "").trim()
  const leftNumber = Number(leftText)
  const rightNumber = Number(rightText)
  if (
    leftText !== "" &&
    rightText !== "" &&
    !Number.isNaN(leftNumber) &&
    !Number.isNaN(rightNumber)
  ) {
    return leftNumber - rightNumber
  }

  const leftDate = Date.parse(leftText)
  const rightDate = Date.parse(rightText)
  if (!Number.isNaN(leftDate) && !Number.isNaN(rightDate)) {
    return leftDate - rightDate
  }

  return leftText.localeCompare(rightText, undefined, {
    numeric: true,
    sensitivity: "base",
  })
}

export function sortReportRows(
  rows: Record<string, string | number>[],
  sortBy: string,
  sortDir: ReportSortDirection
) {
  if (!sortBy) return rows
  const direction = sortDir === "desc" ? -1 : 1
  return [...rows].sort(
    (left, right) => compareValues(left[sortBy] ?? "", right[sortBy] ?? "") * direction
  )
}

export function isReportSortDirection(value: string): value is ReportSortDirection {
  return value === "asc" || value === "desc"
}
