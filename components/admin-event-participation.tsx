"use client"

import * as React from "react"
import { Badge } from "@/components/ui/badge"
import { formatIsoDate } from "@/lib/date-format"
import { SearchBar } from "@/components/search-bar"
import { matchesMemberSearch, matchesSearchQuery } from "@/lib/member-search"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export type EventParticipationRecord = {
  id: string
  eventId: string
  eventTitle: string
  eventDate: string
  eventStatus: string
  memberName: string
  memberEmail: string
  memberPhone: string
  icPassport: string
  memberId: string | null
  certificateNumber: string | null
  institution: string
  role: "attendee" | "speaker" | "volunteer"
  status: string
  recordedAt: string
  details?: string
}

function formatDate(value: string) {
  return formatIsoDate(value)
}

function roleLabel(role: EventParticipationRecord["role"]) {
  switch (role) {
    case "attendee":
      return "Attendee"
    case "speaker":
      return "Speaker"
    case "volunteer":
      return "Volunteer"
  }
}

export function EventParticipationTable({
  records,
  searchQuery,
  roleFilter,
  onSearchQueryChange,
  onRoleFilterChange,
  showEventColumn = true,
}: {
  records: EventParticipationRecord[]
  searchQuery: string
  roleFilter: "all" | EventParticipationRecord["role"]
  onSearchQueryChange?: (value: string) => void
  onRoleFilterChange?: (value: "all" | EventParticipationRecord["role"]) => void
  showEventColumn?: boolean
}) {
  const filtered = records.filter((record) => {
    const matchesRole = roleFilter === "all" || record.role === roleFilter
    const matchesSearch =
      matchesMemberSearch(searchQuery, {
        name: record.memberName,
        icPassport: record.icPassport,
        memberId: record.memberId,
        certificateNumber: record.certificateNumber,
        institution: record.institution,
      }) ||
      matchesSearchQuery(searchQuery, [
        record.eventTitle,
        record.memberEmail,
        record.memberPhone,
        record.role,
        record.status,
        record.details,
      ])
    return matchesRole && matchesSearch
  })

  return (
    <div className="space-y-4">
      {(onSearchQueryChange || onRoleFilterChange) && (
        <div className="flex flex-col gap-2 sm:flex-row">
          {onSearchQueryChange && (
            <SearchBar
              value={searchQuery}
              onChange={onSearchQueryChange}
              placeholder="Search by name, email, phone, IC, member ID, or institution"
              className="sm:w-[360px]"
            />
          )}
          {onRoleFilterChange && (
            <Select
              value={roleFilter}
              onValueChange={(value) =>
                onRoleFilterChange(value as "all" | EventParticipationRecord["role"])
              }
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="attendee">Attendees</SelectItem>
                <SelectItem value="speaker">Speakers</SelectItem>
                <SelectItem value="volunteer">Volunteers</SelectItem>
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
          No participation records found.
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Contact</TableHead>
              {showEventColumn && <TableHead>Event</TableHead>}
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Recorded</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((record) => (
              <TableRow key={record.id}>
                <TableCell>
                  <p className="font-medium">{record.memberName}</p>
                  <p className="text-sm text-muted-foreground">
                    {record.memberId ?? "—"} · {record.icPassport}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {record.institution || "—"}
                  </p>
                </TableCell>
                <TableCell>
                  <p className="text-sm">{record.memberEmail || "—"}</p>
                  <p className="text-sm text-muted-foreground">
                    {record.memberPhone || "—"}
                  </p>
                </TableCell>
                {showEventColumn && (
                  <TableCell>
                    <p className="font-medium">{record.eventTitle}</p>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(record.eventDate)}
                    </p>
                  </TableCell>
                )}
                <TableCell>
                  <Badge variant="outline">{roleLabel(record.role)}</Badge>
                  {record.details && (
                    <p className="mt-1 text-xs text-muted-foreground">{record.details}</p>
                  )}
                </TableCell>
                <TableCell className="capitalize">{record.status}</TableCell>
                <TableCell>{formatDate(record.recordedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  )
}
