"use client"

import { useCallback, useEffect, useState } from "react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { SearchBar } from "@/components/search-bar"
import { formatIsoDate } from "@/lib/date-format"
import { matchesSearchQuery } from "@/lib/member-search"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Megaphone,
  Pin,
  Calendar,
  Filter,
  Bell,
  AlertCircle,
  Info,
} from "lucide-react"
import type { Announcement, AnnouncementPriority } from "@/lib/types"
import {
  compareAnnouncementsByTimeSort,
  isAnnouncementHighlighted,
  type AnnouncementTimeSort,
} from "@/lib/announcement-display"
import { toast } from "sonner"
import { PortalPageHeader } from "@/components/portal-page-header"
import { PortalStatCard } from "@/components/portal-stat-card"
import { LIVE_UPDATE_INTERVAL_MS } from "@/lib/session-timeout"
import { HighlightText } from "@/components/highlight-text"

const priorityColors: Record<AnnouncementPriority, string> = {
  normal: "bg-muted text-muted-foreground",
  important: "bg-amber-500/15 text-amber-600 border-amber-500/20",
  urgent: "bg-red-500/15 text-red-600 border-red-500/20",
}

const priorityIcons: Record<AnnouncementPriority, React.ReactNode> = {
  normal: <Info className="h-4 w-4" />,
  important: <Bell className="h-4 w-4" />,
  urgent: <AlertCircle className="h-4 w-4" />,
}

export default function MemberAnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [priorityFilter, setPriorityFilter] = useState<string>("all")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [timeSort, setTimeSort] = useState<AnnouncementTimeSort>("default")
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null)

  const loadAnnouncements = useCallback(async (showError = false) => {
    try {
      const res = await fetch("/api/member/announcements")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load announcements")
      setAnnouncements(data.announcements)
      return data.announcements as Announcement[]
    } catch (err) {
      if (showError) {
        toast.error(err instanceof Error ? err.message : "Failed to load announcements")
      }
      return [] as Announcement[]
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAnnouncements(true).then((items) => {
      const id = new URLSearchParams(window.location.search).get("id")
      if (!id) return
      const match = items.find((item) => item.id === id)
      if (match) setSelectedAnnouncement(match)
    })
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadAnnouncements(false)
      }
    }, LIVE_UPDATE_INTERVAL_MS)
    const refreshOnFocus = () => {
      void loadAnnouncements(false)
    }
    window.addEventListener("focus", refreshOnFocus)
    return () => {
      clearInterval(interval)
      window.removeEventListener("focus", refreshOnFocus)
    }
  }, [loadAnnouncements])

  const filteredAnnouncements = announcements.filter((a) => {
    const matchesSearch = matchesSearchQuery(searchQuery, [
      a.title,
      a.content,
      a.category,
      a.author,
    ])
    const matchesPriority = priorityFilter === "all" || a.priority === priorityFilter
    const matchesCategory = categoryFilter === "all" || a.category === categoryFilter
    return matchesSearch && matchesPriority && matchesCategory
  })

  const sortedAnnouncements = [...filteredAnnouncements].sort((a, b) =>
    compareAnnouncementsByTimeSort(a, b, timeSort)
  )

  const categories = [...new Set(announcements.map((a) => a.category))]

  const formatDate = (dateString: string) => formatIsoDate(dateString)

  const getRelativeTime = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffTime = Math.abs(now.getTime() - date.getTime())
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

    if (diffDays === 1) return "Today"
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return formatDate(dateString)
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-muted-foreground">
        Loading announcements...
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Announcements"
        description="Read urgent, important, and general notices from PECAMP."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <PortalStatCard
          title="Urgent"
          value={announcements.filter((a) => a.priority === "urgent").length}
          icon={AlertCircle}
          iconClassName="bg-red-500/10 text-red-600"
        />
        <PortalStatCard
          title="Important"
          value={announcements.filter((a) => a.priority === "important").length}
          icon={Bell}
          iconClassName="bg-amber-500/10 text-amber-600"
        />
        <PortalStatCard
          title="Total"
          value={announcements.length}
          icon={Megaphone}
          iconClassName="bg-primary/10 text-primary"
        />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5" />
              Announcement Records
            </CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="Search announcements..."
                className="sm:w-[360px]"
              />
              <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                <SelectTrigger className="w-full sm:w-[140px]">
                  <Filter className="mr-2 h-4 w-4" />
                  <SelectValue placeholder="Priority" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Priority</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                  <SelectItem value="important">Important</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                </SelectContent>
              </Select>
              <Select
                value={timeSort}
                onValueChange={(value) => setTimeSort(value as AnnouncementTimeSort)}
              >
                <SelectTrigger className="w-full sm:w-[170px]">
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Priority first</SelectItem>
                  <SelectItem value="nearest">Time nearest</SelectItem>
                  <SelectItem value="oldest">Time oldest</SelectItem>
                </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-full sm:w-[140px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {sortedAnnouncements.length === 0 ? (
            <div className="py-12 text-center">
              <Megaphone className="mx-auto h-12 w-12 text-muted-foreground/50" />
              <p className="mt-4 text-muted-foreground">No announcements found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {sortedAnnouncements.map((announcement) => (
                <button
                  key={announcement.id}
                  type="button"
                  className="w-full text-left"
                  onClick={() => setSelectedAnnouncement(announcement)}
                >
                  <Card
                    className={`transition-all hover:shadow-md ${
                      isAnnouncementHighlighted(announcement)
                        ? "border-primary/50 bg-primary/5"
                        : ""
                    } ${
                      announcement.priority === "urgent" ? "border-l-4 border-l-red-500" : ""
                    } ${
                      announcement.priority === "important" ? "border-l-4 border-l-amber-500" : ""
                    }`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isAnnouncementHighlighted(announcement) && (
                            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                              <Pin className="mr-1 h-3 w-3" />
                              Pinned
                            </Badge>
                          )}
                          <Badge className={priorityColors[announcement.priority]}>
                            <span className="mr-1">{priorityIcons[announcement.priority]}</span>
                            {announcement.priority}
                          </Badge>
                          <Badge variant="secondary">{announcement.category}</Badge>
                        </div>
                      </div>
                      <CardTitle className="text-xl mt-2">
                        <HighlightText text={announcement.title} query={searchQuery} />
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="line-clamp-3 text-muted-foreground leading-relaxed whitespace-pre-wrap">
                        <HighlightText text={announcement.content} query={searchQuery} />
                      </p>
                      <div className="flex items-center gap-4 mt-4 text-sm text-muted-foreground">
                        <span className="font-medium text-foreground">{announcement.author}</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {getRelativeTime(announcement.date)}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selectedAnnouncement)}
        onOpenChange={(open) => {
          if (!open) setSelectedAnnouncement(null)
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {selectedAnnouncement ? (
            <>
              <DialogHeader>
                <DialogTitle>
                  <HighlightText text={selectedAnnouncement.title} query={searchQuery} />
                </DialogTitle>
                <DialogDescription>
                  {selectedAnnouncement.author} · {formatDate(selectedAnnouncement.date)}
                </DialogDescription>
              </DialogHeader>
              <div className="flex flex-wrap items-center gap-2">
                <Badge className={priorityColors[selectedAnnouncement.priority]}>
                  {selectedAnnouncement.priority}
                </Badge>
                <Badge variant="secondary">{selectedAnnouncement.category}</Badge>
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">
                <HighlightText text={selectedAnnouncement.content} query={searchQuery} />
              </p>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelectedAnnouncement(null)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}
