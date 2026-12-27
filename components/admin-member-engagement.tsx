"use client"

import * as React from "react"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SearchBar } from "@/components/search-bar"
import { matchesMemberSearch } from "@/lib/member-search"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Calendar,
  Eye,
  HandHeart,
  MessageSquare,
  Mic,
  Users,
} from "lucide-react"
import { toast } from "sonner"
import {
  getMemberActivityTypeLabel,
  type MemberActivityRecord,
  type MemberEngagementRecord,
} from "@/lib/member-engagement-types"

type EngagementSummary = {
  membersWithActivity: number
  eventsOrganised: number
  eventsAttended: number
  speakerCount: number
  volunteerCount: number
  forumPosts: number
}

function formatActivityDate(value: string) {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

export function MemberActivityList({
  activities,
}: {
  activities: MemberActivityRecord[]
}) {
  if (activities.length === 0) {
    return (
      <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
        No activity records yet.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      {activities.map((activity) => (
        <div
          key={`${activity.type}-${activity.id}`}
          className="flex items-start justify-between gap-3 rounded-lg border p-3"
        >
          <div className="min-w-0">
            <p className="font-medium">{activity.title}</p>
            <p className="text-xs text-muted-foreground">
              {getMemberActivityTypeLabel(activity.type)} · {formatActivityDate(activity.date)}
            </p>
          </div>
          <Badge variant="outline" className="capitalize shrink-0">
            {activity.status.replaceAll("_", " ")}
          </Badge>
        </div>
      ))}
    </div>
  )
}

export function AdminMemberEngagement() {
  const [members, setMembers] = React.useState<MemberEngagementRecord[]>([])
  const [summary, setSummary] = React.useState<EngagementSummary | null>(null)
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  const [selected, setSelected] = React.useState<MemberEngagementRecord | null>(null)

  React.useEffect(() => {
    let cancelled = false

    async function loadEngagement() {
      try {
        const res = await fetch("/api/admin/engagement")
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load engagement records")
        if (!cancelled) {
          setMembers(data.members ?? [])
          setSummary(data.summary ?? null)
        }
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load engagement records"
        )
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void loadEngagement()
    return () => {
      cancelled = true
    }
  }, [])

  const filteredMembers = members.filter((member) =>
    matchesMemberSearch(searchTerm, {
      name: member.name,
      icPassport: member.icPassport,
      memberId: member.memberId,
      certificateNumber: member.certificateNumber,
      institution: member.institution,
    })
  )

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <SummaryCard
          title="Members with activity"
          value={summary?.membersWithActivity ?? 0}
          icon={Users}
        />
        <SummaryCard
          title="Events organised"
          value={summary?.eventsOrganised ?? 0}
          icon={Calendar}
        />
        <SummaryCard
          title="Event attendances"
          value={summary?.eventsAttended ?? 0}
          icon={Calendar}
        />
        <SummaryCard
          title="Volunteer participations"
          value={summary?.volunteerCount ?? 0}
          icon={HandHeart}
        />
        <SummaryCard
          title="Speaker participations"
          value={summary?.speakerCount ?? 0}
          icon={Mic}
        />
        <SummaryCard
          title="Forum posts"
          value={summary?.forumPosts ?? 0}
          icon={MessageSquare}
        />
      </div>

      <Card className="border shadow-sm">
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold">Member engagement records</h2>
              <p className="text-sm text-muted-foreground">
                Monitor how many events each member organised, attended, volunteered
                for, or spoke at, plus forum and message activity.
              </p>
            </div>
            <SearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              className="sm:w-[360px]"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">
              Loading engagement records...
            </div>
          ) : filteredMembers.length === 0 ? (
            <div className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
              No engagement records found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Member</TableHead>
                    <TableHead className="text-center">Organised</TableHead>
                    <TableHead className="text-center">Attended</TableHead>
                    <TableHead className="text-center">Volunteer</TableHead>
                    <TableHead className="text-center">Speaker</TableHead>
                    <TableHead className="text-center">Forum</TableHead>
                    <TableHead className="text-center">Messages</TableHead>
                    <TableHead className="text-right">Records</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-sm text-muted-foreground">
                          {member.memberId ?? "—"} · {member.institution || "No organisation"}
                        </p>
                      </TableCell>
                      <TableCell className="text-center">{member.eventsOrganised}</TableCell>
                      <TableCell className="text-center">{member.eventsAttended}</TableCell>
                      <TableCell className="text-center">{member.volunteerCount}</TableCell>
                      <TableCell className="text-center">{member.speakerCount}</TableCell>
                      <TableCell className="text-center">
                        {member.forumThreads + member.forumReplies}
                      </TableCell>
                      <TableCell className="text-center">{member.messagesSent}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelected(member)}
                        >
                          <Eye className="mr-1 h-4 w-4" />
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>
                  {selected.memberId ?? "No member ID"} · Organised {selected.eventsOrganised} ·
                  Attended {selected.eventsAttended} · Volunteer {selected.volunteerCount} ·
                  Speaker {selected.speakerCount}
                </DialogDescription>
              </DialogHeader>
              <MemberActivityList activities={selected.activities} />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" type="button">
                    Close
                  </Button>
                </DialogClose>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SummaryCard({
  title,
  value,
  icon: Icon,
}: {
  title: string
  value: number
  icon: React.ComponentType<{ className?: string }>
}) {
  return (
    <Card className="shadow-sm">
      <CardContent className="flex items-start justify-between p-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <p className="text-3xl font-bold tracking-tight">{value}</p>
        </div>
        <div className="rounded-lg bg-sky-500/10 p-3 text-sky-600">
          <Icon className="h-6 w-6" />
        </div>
      </CardContent>
    </Card>
  )
}
