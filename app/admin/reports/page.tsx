"use client"

import * as React from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  FileText,
  Users,
  BarChart3,
  TrendingUp,
  FileSpreadsheet,
  File,
  Clock,
  RefreshCw,
} from "lucide-react"
import { toast } from "sonner"
import {
  DistributionPieChart,
  EngagementBarChart,
  EventParticipationChart,
  MembershipGrowthChart,
  OrganisationBarChart,
} from "@/components/analysis-charts"
import {
  DEFAULT_REPORT_VARIABLES,
  REPORT_TYPES,
  REPORT_VARIABLES,
  type ReportType,
} from "@/lib/report-config"
import { ALL_MEMBERSHIP_OPTIONS } from "@/lib/membership-config"
import {
  sortReportRows,
  type ReportSortDirection,
} from "@/lib/report-sort"
import {
  exportReportExcel,
  exportReportPdf,
  type ReportExportPayload,
} from "@/lib/report-export"

type GeneratedReport = ReportExportPayload & {
  id: string
  reportType: ReportType
  status: "completed"
}

type DashboardStats = {
  membershipGrowth: { month: string; members: number; newMembers: number }[]
  memberDistribution: { type: string; value: number; fill: string }[]
  organisationAnalysis: {
    organisation: string
    fullOrganisation?: string
    members: number
    fill: string
  }[]
  eventAnalysis: {
    title: string
    fullTitle?: string
    registered: number
    capacity: number
  }[]
  eventTypes: { type: string; value: number; fill: string }[]
  engagementAnalysis: { category: string; threads: number; replies: number; likes: number }[]
  paymentAnalysis: { status: string; value: number; fill: string }[]
}

const HISTORY_KEY = "pecamp-admin-reports"

function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10)
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

export default function AdminReportsPage() {
  const [selectedReportType, setSelectedReportType] =
    React.useState<ReportType>("membership")
  const [selectedVariables, setSelectedVariables] = React.useState<string[]>(
    DEFAULT_REPORT_VARIABLES.membership
  )
  const [dateFrom, setDateFrom] = React.useState("")
  const [dateTo, setDateTo] = React.useState("")
  const [membershipType, setMembershipType] = React.useState("all")
  const [memberStatus, setMemberStatus] = React.useState("all")
  const [institute, setInstitute] = React.useState("all")
  const [institutes, setInstitutes] = React.useState<string[]>([])
  const [sortBy, setSortBy] = React.useState(DEFAULT_REPORT_VARIABLES.membership[0])
  const [sortDir, setSortDir] = React.useState<ReportSortDirection>("asc")
  const [isGenerating, setIsGenerating] = React.useState(false)
  const [currentReport, setCurrentReport] = React.useState<GeneratedReport | null>(
    null
  )
  const [history, setHistory] = React.useState<GeneratedReport[]>([])
  const [stats, setStats] = React.useState<DashboardStats | null>(null)

  React.useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY)
      if (stored) setHistory(JSON.parse(stored) as GeneratedReport[])
    } catch {
      setHistory([])
    }

    void fetch("/api/admin/stats")
      .then((res) => res.json())
      .then((data) => {
        if (data.membershipGrowth) setStats(data)
      })
      .catch(() => undefined)

    void fetch("/api/admin/reports")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.institutes)) setInstitutes(data.institutes)
      })
      .catch(() => undefined)
  }, [])

  const availableVariables = REPORT_VARIABLES[selectedReportType]

  const handleReportTypeChange = (value: string) => {
    const reportType = value as ReportType
    setSelectedReportType(reportType)
    setSelectedVariables(DEFAULT_REPORT_VARIABLES[reportType])
    setSortBy(DEFAULT_REPORT_VARIABLES[reportType][0] ?? "")
    setSortDir("asc")
  }

  const toggleVariable = (key: string, checked: boolean) => {
    setSelectedVariables((current) => {
      const next = checked
        ? current.includes(key)
          ? current
          : [...current, key]
        : current.filter((item) => item !== key)
      if (!next.includes(sortBy)) {
        setSortBy(next[0] ?? "")
      }
      return next
    })
  }

  const applySort = (column: string, direction: ReportSortDirection = sortDir) => {
    setSortBy(column)
    setSortDir(direction)
    setCurrentReport((current) => {
      if (!current) return current
      const rows = sortReportRows(current.rows, column, direction)
      const updated = { ...current, rows }
      persistHistory([
        updated,
        ...history.filter((item) => item.id !== updated.id),
      ])
      return updated
    })
  }

  const applyPreset = (preset: "this-month" | "last-month" | "this-quarter" | "this-year") => {
    const now = new Date()
    if (preset === "this-month") {
      setDateFrom(toDateInput(startOfMonth(now)))
      setDateTo(toDateInput(now))
      return
    }
    if (preset === "last-month") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const end = new Date(now.getFullYear(), now.getMonth(), 0)
      setDateFrom(toDateInput(start))
      setDateTo(toDateInput(end))
      return
    }
    if (preset === "this-quarter") {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3
      setDateFrom(toDateInput(new Date(now.getFullYear(), quarterStartMonth, 1)))
      setDateTo(toDateInput(now))
      return
    }
    setDateFrom(toDateInput(new Date(now.getFullYear(), 0, 1)))
    setDateTo(toDateInput(now))
  }

  const persistHistory = (reports: GeneratedReport[]) => {
    setHistory(reports)
    localStorage.setItem(HISTORY_KEY, JSON.stringify(reports.slice(0, 20)))
  }

  const generateReport = async () => {
    if (selectedVariables.length === 0) {
      toast.error("Select at least one variable")
      return null
    }

    setIsGenerating(true)
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportType: selectedReportType,
          dateFrom,
          dateTo,
          variables: selectedVariables,
          membershipType: membershipType === "all" ? "" : membershipType,
          memberStatus: memberStatus === "all" ? "" : memberStatus,
          institute: institute === "all" ? "" : institute,
          sortBy,
          sortDir,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to generate report")

      const report: GeneratedReport = {
        ...data,
        id: `RPT-${Date.now()}`,
        status: "completed",
      }
      setCurrentReport(report)
      persistHistory([report, ...history.filter((item) => item.id !== report.id)])
      toast.success("Report generated")
      return report
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate report")
      return null
    } finally {
      setIsGenerating(false)
    }
  }

  const ensureReport = async () => {
    if (currentReport) return currentReport
    return generateReport()
  }

  const handleExport = async (format: "pdf" | "excel", report?: GeneratedReport) => {
    const target = report ?? (await ensureReport())
    if (!target) return

    const stamp = new Date().toISOString().slice(0, 10)
    const baseName = `${target.reportType}-report-${stamp}`
    try {
      if (format === "pdf") {
        await exportReportPdf(target, `${baseName}.pdf`)
        toast.success("PDF downloaded")
        return
      }
      await exportReportExcel(target, `${baseName}.xlsx`)
      toast.success("Excel downloaded")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to export report")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
        </div>
      </div>

      <Tabs defaultValue="generate" className="space-y-6">
        <TabsList>
          <TabsTrigger value="generate">Generate Report</TabsTrigger>
          <TabsTrigger value="analytics">Analytics Dashboard</TabsTrigger>
          <TabsTrigger value="history">Report History</TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle>Report Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Report Type</Label>
                  <Select value={selectedReportType} onValueChange={handleReportTypeChange}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {REPORT_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Variables</Label>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setSelectedVariables(availableVariables.map((item) => item.key))
                        }
                      >
                        Select all
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedVariables([])}
                      >
                        Untick all
                      </Button>
                    </div>
                  </div>
                  <div className="max-h-64 space-y-2 overflow-y-auto rounded-md border p-3">
                    {availableVariables.map((variable) => (
                      <label
                        key={variable.key}
                        className="flex items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={selectedVariables.includes(variable.key)}
                          onCheckedChange={(checked) =>
                            toggleVariable(variable.key, checked === true)
                          }
                        />
                        {variable.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Membership Type</Label>
                  <Select value={membershipType} onValueChange={setMembershipType}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All membership types</SelectItem>
                      {ALL_MEMBERSHIP_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Member Status</Label>
                  <Select value={memberStatus} onValueChange={setMemberStatus}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All members</SelectItem>
                      <SelectItem value="active">Active members</SelectItem>
                      <SelectItem value="inactive">Inactive members</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Institute</Label>
                  <Select value={institute} onValueChange={setInstitute}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All institutes</SelectItem>
                      {institutes.map((name) => (
                        <SelectItem key={name} value={name}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Sort by Variable</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Select
                      value={sortBy}
                      onValueChange={(value) => {
                        if (currentReport) applySort(value, sortDir)
                        else setSortBy(value)
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select variable" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableVariables
                          .filter((variable) => selectedVariables.includes(variable.key))
                          .map((variable) => (
                            <SelectItem key={variable.key} value={variable.key}>
                              {variable.label}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    <Select
                      value={sortDir}
                      onValueChange={(value) => {
                        const direction = value as ReportSortDirection
                        if (currentReport) applySort(sortBy, direction)
                        else setSortDir(direction)
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="asc">Ascending</SelectItem>
                        <SelectItem value="desc">Descending</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Date Range</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                    />
                    <Input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Quick Presets</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" size="sm" onClick={() => applyPreset("this-month")}>
                      This Month
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => applyPreset("last-month")}>
                      Last Month
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => applyPreset("this-quarter")}>
                      This Quarter
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => applyPreset("this-year")}>
                      This Year
                    </Button>
                  </div>
                </div>

                <div className="space-y-2 pt-4">
                  <Button
                    className="w-full"
                    onClick={() => void generateReport()}
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <FileText className="mr-2 h-4 w-4" />
                        Generate Report
                      </>
                    )}
                  </Button>
                </div>

                <div className="space-y-2 border-t pt-4">
                  <Label>Export Options</Label>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => void handleExport("pdf")}
                    >
                      <File className="mr-2 h-4 w-4" />
                      PDF
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => void handleExport("excel")}
                    >
                      <FileSpreadsheet className="mr-2 h-4 w-4" />
                      Excel
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Report Preview</CardTitle>
                <CardDescription>
                  {currentReport
                    ? `${currentReport.title} · ${currentReport.dateRange}`
                    : "Generate a report to preview the selected variables."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!currentReport ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center">
                    <FileText className="h-12 w-12 text-muted-foreground/50" />
                    <p className="mt-4 text-muted-foreground">
                      Select the report type and variables, then generate the report.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="grid gap-4 sm:grid-cols-3">
                      {currentReport.summary.map((item, index) => (
                        <div
                          key={item.label}
                          className="rounded-lg border p-4 text-center"
                          style={{
                            backgroundColor:
                              index % 3 === 0
                                ? "#ECFDF3"
                                : index % 3 === 1
                                  ? "#EFF6FF"
                                  : "#FFF7ED",
                          }}
                        >
                          {index % 3 === 0 ? (
                            <Users className="mx-auto h-8 w-8 text-emerald-600" />
                          ) : index % 3 === 1 ? (
                            <TrendingUp className="mx-auto h-8 w-8 text-sky-600" />
                          ) : (
                            <BarChart3 className="mx-auto h-8 w-8 text-amber-600" />
                          )}
                          <p className="mt-2 text-2xl font-bold">{item.value}</p>
                          <p className="text-sm text-muted-foreground">{item.label}</p>
                        </div>
                      ))}
                    </div>

                    <div className="overflow-x-auto rounded-md border">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            {currentReport.columns.map((column) => (
                              <TableHead key={column.key}>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-1 font-medium"
                                  onClick={() =>
                                    applySort(
                                      column.key,
                                      sortBy === column.key && sortDir === "asc"
                                        ? "desc"
                                        : "asc"
                                    )
                                  }
                                >
                                  {column.label}
                                  {sortBy === column.key
                                    ? sortDir === "asc"
                                      ? " ↑"
                                      : " ↓"
                                    : ""}
                                </button>
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {currentReport.rows.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={currentReport.columns.length}
                                className="py-8 text-center text-muted-foreground"
                              >
                                No records found for this configuration.
                              </TableCell>
                            </TableRow>
                          ) : (
                            currentReport.rows.map((row, index) => (
                              <TableRow key={`${currentReport.id}-${index}`}>
                                {currentReport.columns.map((column) => (
                                  <TableCell key={column.key} className="align-top">
                                    {String(row[column.key] ?? "—") || "—"}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-emerald-50 to-sky-50 dark:from-emerald-950/50 dark:to-sky-950/40">
                <CardTitle>Membership Trend</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <MembershipGrowthChart data={stats?.membershipGrowth ?? []} />
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-amber-50 to-violet-50 dark:from-amber-950/50 dark:to-violet-950/40">
                <CardTitle>Membership Distribution</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <DistributionPieChart
                  data={stats?.memberDistribution ?? []}
                  nameKey="type"
                  emptyMessage="No member data yet"
                />
              </CardContent>
            </Card>

            <Card className="overflow-hidden lg:col-span-2">
              <CardHeader className="bg-gradient-to-r from-violet-50 to-sky-50 dark:from-violet-950/50 dark:to-sky-950/40">
                <CardTitle>Organisation Analysis</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <OrganisationBarChart data={stats?.organisationAnalysis ?? []} />
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-sky-50 to-emerald-50 dark:from-sky-950/50 dark:to-emerald-950/40">
                <CardTitle>Event Participation</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <EventParticipationChart data={stats?.eventAnalysis ?? []} />
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-amber-50 to-rose-50 dark:from-amber-950/50 dark:to-rose-950/40">
                <CardTitle>Event Types</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <DistributionPieChart
                  data={stats?.eventTypes ?? []}
                  nameKey="type"
                  emptyMessage="No event type data yet"
                />
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-rose-50 to-violet-50 dark:from-rose-950/50 dark:to-violet-950/40">
                <CardTitle>Engagement Analysis</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <EngagementBarChart data={stats?.engagementAnalysis ?? []} />
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="bg-gradient-to-r from-emerald-50 to-sky-50 dark:from-emerald-950/50 dark:to-sky-950/40">
                <CardTitle>Payment Status</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <DistributionPieChart
                  data={stats?.paymentAnalysis ?? []}
                  nameKey="status"
                  emptyMessage="No payment data yet"
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Generated Reports</CardTitle>
              <CardDescription>
                Download previously generated reports as PDF or Excel.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {history.length === 0 ? (
                <p className="py-8 text-center text-muted-foreground">
                  No reports have been generated yet.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Report Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Date Range</TableHead>
                      <TableHead>Generated</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((report) => (
                      <TableRow key={report.id}>
                        <TableCell className="font-medium">{report.title}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {report.reportType}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {report.dateRange}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {report.generatedAt}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge className="bg-emerald-500/15 text-emerald-600">
                            {report.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleExport("pdf", report)}
                            >
                              <File className="mr-1 h-4 w-4" />
                              PDF
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleExport("excel", report)}
                            >
                              <FileSpreadsheet className="mr-1 h-4 w-4" />
                              Excel
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
