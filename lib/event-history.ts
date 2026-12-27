export function isEventHistory(event: {
  status: string
  date: string
  endDate?: string
}) {
  if (event.status === "completed" || event.status === "cancelled") return true
  const endValue = event.endDate || event.date
  const endDate = new Date(`${endValue}T23:59:59`)
  if (Number.isNaN(endDate.getTime())) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return endDate < today
}
