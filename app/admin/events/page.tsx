"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { LoadingState } from "@/components/loading-state"
import { StatusBadge } from "@/components/status-badge"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Plus,
  Calendar,
  MapPin,
  Clock,
  MoreHorizontal,
  Edit,
  Trash2,
  Eye,
  CalendarDays,
  LayoutGrid,
  FileText,
  Mic,
  HandHeart,
  CheckCircle,
  XCircle,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { Event, EventType } from "@/lib/types"
import { SearchBar } from "@/components/search-bar"
import { matchesSearchQuery } from "@/lib/member-search"
import { isEventHistory } from "@/lib/event-history"
import { getEventDisplayStatus } from "@/lib/event-schedule"
import { getTodayDateString, isPastDate } from "@/lib/date-format"
import {
  EventParticipationTable,
  type EventParticipationRecord,
} from "@/components/admin-event-participation"
import {
  compareEventApplicationsByPending,
  compareEventsByDate,
  formatEventDate,
  formatEventHostingLabel,
  formatEventTimeRange,
  getEventApplicationTypeBadgeClass,
  getEventApplicationTypeLabel,
  toTimeInputValue,
} from "@/lib/event-utils"
import { toast } from "sonner"
import { formatIsoDate } from "@/lib/date-format"

interface EventApplication {
  id: string
  eventId: string
  eventTitle: string
  applicantName: string
  applicantEmail: string
  applicantPhone?: string
  applicantIcPassport?: string
  applicantInstitution?: string
  applicantMembershipNumber?: string | null
  applicantApplicationId?: string
  type: "new_event" | "speaker" | "volunteer"
  status: "pending" | "approved" | "rejected"
  submittedAt: string
  details?: string
  description?: string
  rejectionReason?: string
  eventDate?: string
  eventTime?: string
  eventLocation?: string
  eventType?: string
  eventCapacity?: number | null
  proposedTitle?: string
  proposedDescription?: string
  proposedType?: string
  proposedDate?: string
  proposedTime?: string
  proposedLocation?: string
  proposedCapacity?: number | null
  proposedRecruitSpeakers?: boolean
  proposedRecruitVolunteers?: boolean
  speakerTopic?: string
  speakerBio?: string
  speakerExperience?: string
  volunteerRole?: string
  volunteerAvailability?: string
  volunteerSkills?: string
}

type EventFormState = {
  title: string
  description: string
  type: EventType | ""
  capacity: string
  date: string
  endDate: string
  time: string
  endTime: string
  location: string
  recruitSpeakers: boolean
  recruitVolunteers: boolean
}

const emptyEventForm = (): EventFormState => ({
  title: "",
  description: "",
  type: "",
  capacity: "",
  date: "",
  endDate: "",
  time: "",
  endTime: "",
  location: "",
  recruitSpeakers: false,
  recruitVolunteers: false,
})

function isEventFormComplete(form: EventFormState) {
  return Boolean(
    form.title.trim() &&
      form.description.trim() &&
      form.type &&
      form.date &&
      form.time.trim() &&
      form.endTime.trim() &&
      form.location.trim() &&
      form.capacity
  )
}

const eventTypeColors: Record<EventType, string> = {
  workshop: "bg-blue-500/15 text-blue-600 border-blue-500/20",
  seminar: "bg-purple-500/15 text-purple-600 border-purple-500/20",
  conference: "bg-amber-500/15 text-amber-600 border-amber-500/20",
  webinar: "bg-emerald-500/15 text-emerald-600 border-emerald-500/20",
  social: "bg-pink-500/15 text-pink-600 border-pink-500/20",
  other: "bg-slate-500/15 text-slate-600 border-slate-500/20",
}

export default function AdminEventsPage() {
  const router = useRouter()
  const [events, setEvents] = React.useState<Event[]>([])
  const [applications, setApplications] = React.useState<EventApplication[]>([])
  const [eventUpdates, setEventUpdates] = React.useState<
    Array<{
      id: string
      eventId: string
      eventTitle: string
      hostName: string
      status: string
      title: string
      date: string
      location: string
      submittedAt: string
    }>
  >([])
  const [participation, setParticipation] = React.useState<EventParticipationRecord[]>([])
  const [participationRoleFilter, setParticipationRoleFilter] = React.useState<
    "all" | EventParticipationRecord["role"]
  >("all")
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState<EventType | "all">("all")
  const [viewMode, setViewMode] = React.useState<"grid" | "calendar">("grid")
  const [activeTab, setActiveTab] = React.useState("events")
  const [applicationTypeFilter, setApplicationTypeFilter] = React.useState<
    "all" | "new_event" | "speaker" | "volunteer" | "event_update"
  >("all")
  const [createDialogOpen, setCreateDialogOpen] = React.useState(false)
  const [editDialogOpen, setEditDialogOpen] = React.useState(false)
  const [editingEventId, setEditingEventId] = React.useState<string | null>(null)
  const [selectedApplication, setSelectedApplication] = React.useState<EventApplication | null>(null)
  const [applicationDetailsOpen, setApplicationDetailsOpen] = React.useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = React.useState(false)
  const [rejectingApplication, setRejectingApplication] = React.useState<EventApplication | null>(null)
  const [rejectionReason, setRejectionReason] = React.useState("")
  const [isRejecting, setIsRejecting] = React.useState(false)
  const [isCreating, setIsCreating] = React.useState(false)
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [isCancelling, setIsCancelling] = React.useState(false)
  const [eventToCancel, setEventToCancel] = React.useState<Event | null>(null)
  const [createForm, setCreateForm] = React.useState<EventFormState>(emptyEventForm())
  const [editForm, setEditForm] = React.useState<EventFormState>(emptyEventForm())

  const loadData = React.useCallback(async () => {
    try {
      const [eventsRes, appsRes, participationRes, updatesRes] = await Promise.all([
        fetch("/api/admin/events", { credentials: "include" }),
        fetch("/api/admin/events/applications", { credentials: "include" }),
        fetch("/api/admin/events/participation", { credentials: "include" }),
        fetch("/api/admin/events/updates", { credentials: "include" }),
      ])
      const eventsData = await eventsRes.json()
      const appsData = await appsRes.json()
      const participationData = await participationRes.json()
      const updatesData = await updatesRes.json()

      if (eventsRes.ok) {
        setEvents(Array.isArray(eventsData) ? eventsData : [])
      } else {
        toast.error(eventsData.error ?? "Failed to load events")
        setEvents([])
      }

      if (participationRes.ok) {
        setParticipation(
          Array.isArray(participationData.records) ? participationData.records : []
        )
      } else {
        setParticipation([])
      }

      if (appsRes.ok) {
        const nextApplications = Array.isArray(appsData) ? appsData : []
        setApplications(nextApplications)
        setSelectedApplication((current) =>
          current
            ? nextApplications.find((app) => app.id === current.id) ?? current
            : current
        )
      } else {
        setApplications([])
      }

      if (updatesRes.ok) {
        setEventUpdates(Array.isArray(updatesData) ? updatesData : [])
      } else {
        setEventUpdates([])
      }
    } catch {
      toast.error("Failed to load events")
      setEvents([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  React.useEffect(() => {
    const timer = window.setInterval(() => {
      void loadData()
    }, 10000)
    return () => window.clearInterval(timer)
  }, [loadData])

  const filteredEvents = events.filter((event) => {
    const matchesSearch = matchesSearchQuery(searchQuery, [
      event.title,
      event.description,
      event.location,
      event.type,
      event.hostName,
      ...(event.coHosts ?? []),
    ])
    const matchesType = typeFilter === "all" || event.type === typeFilter
    return matchesSearch && matchesType
  })

  const filteredApplications = applications
    .filter((app) => {
      const matchesType =
        applicationTypeFilter === "all" || app.type === applicationTypeFilter
      const matchesSearch = matchesSearchQuery(searchQuery, [
        app.eventTitle,
        app.applicantName,
        app.applicantEmail,
        app.type,
        getEventApplicationTypeLabel(app.type),
        app.status,
        app.description,
        app.details,
        app.rejectionReason,
        app.eventDate,
        app.eventTime,
        app.eventLocation,
      ])
      return matchesType && matchesSearch
    })
    .sort(compareEventApplicationsByPending)

  const upcomingEvents = filteredEvents
    .filter(
      (event) =>
        !isEventHistory(event) ||
        Boolean(event.hostName && event.hostName !== "PECAMP")
    )
    .sort((a, b) => {
      const aHistory = isEventHistory(a) ? 1 : 0
      const bHistory = isEventHistory(b) ? 1 : 0
      if (aHistory !== bHistory) return aHistory - bHistory
      return compareEventsByDate(a, b, aHistory ? "desc" : "asc")
    })
  const pastEvents = filteredEvents
    .filter((event) => isEventHistory(event))
    .sort((a, b) => compareEventsByDate(a, b, "desc"))
  const pendingApplications = applications.filter((a) => a.status === "pending")
  const pendingEventApplications = pendingApplications.filter(
    (a) => a.type === "new_event"
  ).length
  const pendingSpeakerApplications = pendingApplications.filter(
    (a) => a.type === "speaker"
  ).length
  const pendingVolunteerApplications = pendingApplications.filter(
    (a) => a.type === "volunteer"
  ).length
  const pendingEventUpdates = eventUpdates.filter((update) => update.status === "pending")
  const applicationEmptyMessage =
    applicationTypeFilter === "new_event"
      ? "Event hosting applications will appear here"
      : applicationTypeFilter === "speaker"
        ? "Speaker applications will appear here"
        : applicationTypeFilter === "volunteer"
          ? "Volunteer applications will appear here"
          : applicationTypeFilter === "event_update"
            ? "Hosted event change requests will appear here"
            : "Event hosting, speaker, volunteer, and event update requests will appear here"

  const viewEventDetails = (event: Event) => {
    router.push(`/admin/events/${event.id}`)
  }

  const openEditDialog = (event: Event) => {
    setEditingEventId(event.id)
    setEditForm({
      title: event.title,
      description: event.description,
      type: event.type,
      capacity: String(event.capacity),
      date: event.date,
      endDate: event.endDate || event.date,
      time: toTimeInputValue(event.time),
      endTime: toTimeInputValue(event.endTime),
      location: event.location,
      recruitSpeakers: event.recruitSpeakers,
      recruitVolunteers: event.recruitVolunteers,
    })
    setEditDialogOpen(true)
  }

  const handleCancelEvent = (event: Event) => {
    if (event.status === "cancelled") {
      toast.info("This event is already cancelled")
      return
    }
    setEventToCancel(event)
  }

  const confirmCancelEvent = async () => {
    if (!eventToCancel) return

    const eventId = eventToCancel.id
    const previousEvents = events
    setEvents((current) =>
      current.map((event) =>
        event.id === eventId ? { ...event, status: "cancelled" } : event
      )
    )
    toast.success("Event cancelled successfully")
    setEventToCancel(null)
    setIsCancelling(true)
    try {
      const res = await fetch(`/api/admin/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to cancel event")
      await loadData()
    } catch (err) {
      setEvents(previousEvents)
      toast.error(err instanceof Error ? err.message : "Failed to cancel event")
    } finally {
      setIsCancelling(false)
    }
  }

  const handleUpdateEvent = async () => {
    if (
      !editingEventId ||
      !editForm.title.trim() ||
      !editForm.description.trim() ||
      !editForm.type ||
      !editForm.date ||
      !editForm.time.trim() ||
      !editForm.endTime.trim() ||
      !editForm.location.trim() ||
      !editForm.capacity
    ) {
      toast.error("Please fill in all required fields")
      return
    }
    const editingEvent = events.find((event) => event.id === editingEventId)
    if (
      (editForm.date !== editingEvent?.date && isPastDate(editForm.date)) ||
      ((editForm.endDate || editForm.date) !== (editingEvent?.endDate || editingEvent?.date) &&
        isPastDate(editForm.endDate || editForm.date))
    ) {
      toast.error("Event hosting cannot use a date that has already passed")
      return
    }

    const eventId = editingEventId
    const payload = {
      title: editForm.title,
      description: editForm.description,
      type: editForm.type,
      date: editForm.date,
      endDate: editForm.endDate || editForm.date,
      time: editForm.time,
      endTime: editForm.endTime,
      location: editForm.location,
      capacity: Number(editForm.capacity),
      recruitSpeakers: editForm.recruitSpeakers,
      recruitVolunteers: editForm.recruitVolunteers,
    }
    setEditForm(emptyEventForm())
    setEditingEventId(null)
    setEditDialogOpen(false)
    setIsUpdating(true)
    try {
      const res = await fetch(`/api/admin/events/${eventId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update event")
      await loadData()
      toast.success("Event updated successfully!")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update event")
    } finally {
      setIsUpdating(false)
    }
  }

  const handleApproveApplication = async (appId: string) => {
    const previousApplications = applications
    setApplications((current) =>
      current.map((application) =>
        application.id === appId ? { ...application, status: "approved" } : application
      )
    )
    toast.success("Application approved successfully!")
    setApplicationDetailsOpen(false)
    try {
      const res = await fetch(`/api/admin/events/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to approve application")
      if (data.event) {
        setEvents((current) => {
          const withoutCurrent = current.filter((event) => event.id !== data.event.id)
          return [...withoutCurrent, data.event]
        })
        setActiveTab("events")
        setSearchQuery("")
        setTypeFilter("all")
      }
    } catch (err) {
      setApplications(previousApplications)
      toast.error(err instanceof Error ? err.message : "Failed to approve application")
    }
  }

  const openRejectDialog = (application: EventApplication) => {
    setRejectingApplication(application)
    setRejectionReason("")
    setApplicationDetailsOpen(false)
    setRejectDialogOpen(true)
  }

  const handleRejectApplication = async () => {
    if (!rejectingApplication) return
    if (!rejectionReason.trim()) {
      toast.error("A rejection reason is required")
      return
    }

    const applicationId = rejectingApplication.id
    const reason = rejectionReason.trim()
    const previousApplications = applications
    setApplications((current) =>
      current.map((application) =>
        application.id === applicationId
          ? { ...application, status: "rejected", rejectionReason: reason }
          : application
      )
    )
    toast.success("Application rejected and email sent")
    setRejectDialogOpen(false)
    setApplicationDetailsOpen(false)
    setRejectingApplication(null)
    setRejectionReason("")
    setIsRejecting(true)
    try {
      const res = await fetch(`/api/admin/events/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "rejected",
          rejectionReason: reason,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to reject application")
      await loadData()
    } catch (err) {
      setApplications(previousApplications)
      toast.error(err instanceof Error ? err.message : "Failed to reject application")
    } finally {
      setIsRejecting(false)
    }
  }

  const handleCreateEvent = async () => {
    if (
      !createForm.title.trim() ||
      !createForm.description.trim() ||
      !createForm.type ||
      !createForm.date ||
      !createForm.time.trim() ||
      !createForm.endTime.trim() ||
      !createForm.location.trim() ||
      !createForm.capacity
    ) {
      toast.error("Please fill in all required fields (title, description, type, date, start time, end time, location, capacity)")
      return
    }
    if (isPastDate(createForm.date) || isPastDate(createForm.endDate || createForm.date)) {
      toast.error("Event hosting cannot use a date that has already passed")
      return
    }
    const payload = {
      title: createForm.title,
      description: createForm.description,
      type: createForm.type,
      date: createForm.date,
      endDate: createForm.endDate || createForm.date,
      time: createForm.time,
      endTime: createForm.endTime,
      location: createForm.location,
      capacity: Number(createForm.capacity),
      recruitSpeakers: createForm.recruitSpeakers,
      recruitVolunteers: createForm.recruitVolunteers,
    }
    setCreateForm(emptyEventForm())
    setCreateDialogOpen(false)
    setIsCreating(true)
    try {
      const res = await fetch("/api/admin/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to create event")
      setEvents((current) => {
        const next = current.some((event) => event.id === data.id)
          ? current.map((event) => (event.id === data.id ? data : event))
          : [data as Event, ...current]
        return next
      })
      setActiveTab("events")
      toast.success("Event created successfully!")
      void loadData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create event")
    } finally {
      setIsCreating(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-green-500/10 text-green-600 border-green-500/20"
      case "rejected": return "bg-red-500/10 text-red-600 border-red-500/20"
      default: return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
    }
  }

  return (
    <div className="space-y-6">
      {isLoading ? (
        <LoadingState message="Loading events..." />
      ) : (
        <>
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Events</h1>
        </div>
        <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Create Event
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create New Event</DialogTitle>
              <DialogDescription>Fill in the details to create a new event</DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="title">Event Title *</Label>
                <Input
                  id="title"
                  placeholder="Enter event title"
                  value={createForm.title}
                  onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  placeholder="Describe the event..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="type">Event Type *</Label>
                  <Select
                    value={createForm.type}
                    onValueChange={(value) => setCreateForm({ ...createForm, type: value as EventType })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="conference">Conference</SelectItem>
                      <SelectItem value="workshop">Workshop</SelectItem>
                      <SelectItem value="seminar">Seminar</SelectItem>
                      <SelectItem value="webinar">Webinar</SelectItem>
                      <SelectItem value="social">Social</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="capacity">Capacity *</Label>
                  <Input
                    id="capacity"
                    type="number"
                    placeholder="100"
                    value={createForm.capacity}
                    onChange={(e) => setCreateForm({ ...createForm, capacity: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="date">Start Date *</Label>
                <Input
                  id="date"
                  type="date"
                  min={getTodayDateString()}
                  value={createForm.date}
                  onChange={(e) => setCreateForm({ ...createForm, date: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="time">Start Time *</Label>
                  <Input
                    id="time"
                    type="time"
                    value={createForm.time}
                    onChange={(e) => setCreateForm({ ...createForm, time: e.target.value })}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="end-time">End Time *</Label>
                  <Input
                    id="end-time"
                    type="time"
                    value={createForm.endTime}
                    onChange={(e) => setCreateForm({ ...createForm, endTime: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="location">Location *</Label>
                <Input
                  id="location"
                  placeholder="Enter venue or online link"
                  value={createForm.location}
                  onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })}
                />
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="recruitSpeakers"
                    checked={createForm.recruitSpeakers}
                    onCheckedChange={(checked) =>
                      setCreateForm({ ...createForm, recruitSpeakers: checked === true })
                    }
                  />
                  <Label htmlFor="recruitSpeakers" className="font-normal">
                    Recruit speakers for this event
                  </Label>
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="recruitVolunteers"
                    checked={createForm.recruitVolunteers}
                    onCheckedChange={(checked) =>
                      setCreateForm({ ...createForm, recruitVolunteers: checked === true })
                    }
                  />
                  <Label htmlFor="recruitVolunteers" className="font-normal">
                    Recruit volunteers for this event
                  </Label>
                </div>
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
              <Button variant="outline" type="button">Cancel</Button>
            </DialogClose>
              <Button
                onClick={handleCreateEvent}
                disabled={isCreating || !isEventFormComplete(createForm)}
              >
                {isCreating ? "Creating..." : "Create Event"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="shrink-0">Event Records</CardTitle>
            <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center lg:w-auto lg:justify-end">
              <SearchBar
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder={
                  activeTab === "applications"
                    ? "Search applications..."
                    : activeTab === "participation"
                      ? "Search by name, IC, member ID, membership number, or institution"
                      : "Search events..."
                }
                className="sm:w-[360px]"
              />
              {activeTab !== "applications" && activeTab !== "participation" && (
                <Select value={typeFilter} onValueChange={(value) => setTypeFilter(value as EventType | "all")}>
                  <SelectTrigger className="w-full sm:w-[180px]">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Types</SelectItem>
                    <SelectItem value="conference">Conference</SelectItem>
                    <SelectItem value="workshop">Workshop</SelectItem>
                    <SelectItem value="seminar">Seminar</SelectItem>
                    <SelectItem value="webinar">Webinar</SelectItem>
                    <SelectItem value="social">Social</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {activeTab !== "applications" && activeTab !== "participation" && (
                <div className="flex gap-1 rounded-lg border border-border p-1">
                  <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="sm" onClick={() => setViewMode("grid")}>
                    <LayoutGrid className="h-4 w-4" />
                  </Button>
                  <Button variant={viewMode === "calendar" ? "secondary" : "ghost"} size="sm" onClick={() => setViewMode("calendar")}>
                    <CalendarDays className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="w-full">
          <TabsTrigger value="events">
            Event List
          </TabsTrigger>
          <TabsTrigger value="applications">
            Contribution Applications
            <Badge variant="destructive" className="ml-2">
              {pendingApplications.length + pendingEventUpdates.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="participation">Participation</TabsTrigger>
          <TabsTrigger value="past">Event History</TabsTrigger>
        </TabsList>

        <TabsContent value="events">
          {viewMode === "grid" ? (
            <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {upcomingEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onViewDetails={() => viewEventDetails(event)}
                  onEdit={() => openEditDialog(event)}
                  onCancel={() => handleCancelEvent(event)}
                />
              ))}
              {upcomingEvents.length === 0 && (
                <div className="col-span-full text-center py-12">
                  <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50" />
                  <p className="mt-4 text-lg font-medium">No upcoming events</p>
                  <p className="text-muted-foreground">Create a new event to get started.</p>
                </div>
              )}
            </div>
          ) : (
            <CalendarView events={upcomingEvents} onViewDetails={viewEventDetails} />
          )}
        </TabsContent>

        <TabsContent value="applications" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Ordinary event registration is confirmed immediately and does not appear here. Event hosting, speaker, volunteer applications, and hosted event changes require approval. Approved hosting events list PECAMP as co-host.
          </p>
          <Tabs
            value={applicationTypeFilter}
            onValueChange={(value) =>
              setApplicationTypeFilter(
                value as "all" | "new_event" | "speaker" | "volunteer" | "event_update"
              )
            }
          >
            <TabsList className="flex h-auto flex-wrap">
              <TabsTrigger value="all">
                All
              </TabsTrigger>
              <TabsTrigger value="new_event">
                Event Hosting
                <Badge variant="destructive" className="ml-2">{pendingEventApplications}</Badge>
              </TabsTrigger>
              <TabsTrigger value="speaker">
                Speaker Applications
                <Badge variant="destructive" className="ml-2">{pendingSpeakerApplications}</Badge>
              </TabsTrigger>
              <TabsTrigger value="volunteer">
                Volunteer Applications
                <Badge variant="destructive" className="ml-2">{pendingVolunteerApplications}</Badge>
              </TabsTrigger>
              <TabsTrigger value="event_update">
                Event Updates
                <Badge variant="destructive" className="ml-2">{pendingEventUpdates.length}</Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {applicationTypeFilter === "event_update" ||
          (applicationTypeFilter === "all" && pendingEventUpdates.length > 0) ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {(applicationTypeFilter === "event_update" ? eventUpdates : pendingEventUpdates).map(
                (update) => (
                  <Card key={update.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="outline">Event Update</Badge>
                        <Badge variant="outline" className="capitalize">
                          {update.status}
                        </Badge>
                      </div>
                      <CardTitle className="text-lg">{update.eventTitle}</CardTitle>
                      <CardDescription>
                        {update.hostName} proposed changes to {update.title}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm">
                      <p className="text-muted-foreground">
                        {update.date} · {update.location}
                      </p>
                      <Button
                        className="w-full"
                        onClick={() => router.push(`/admin/events/${update.eventId}`)}
                      >
                        Review changes
                      </Button>
                    </CardContent>
                  </Card>
                )
              )}
            </div>
          ) : null}
          {applicationTypeFilter === "event_update" ? (
            eventUpdates.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No applications</p>
                <p className="text-muted-foreground">{applicationEmptyMessage}</p>
              </div>
            ) : null
          ) : filteredApplications.length === 0 &&
            !(applicationTypeFilter === "all" && pendingEventUpdates.length > 0) ? (
            <div className="flex flex-col items-center justify-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground/50" />
              <p className="mt-4 text-lg font-medium">No applications</p>
              <p className="text-muted-foreground">{applicationEmptyMessage}</p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredApplications.map((app) => (
                <ApplicationCard
                  key={app.id}
                  application={app}
                  statusClassName={getStatusColor(app.status)}
                  onView={() => {
                    setSelectedApplication(app)
                    setApplicationDetailsOpen(true)
                  }}
                  onReject={() => openRejectDialog(app)}
                  onApprove={() => handleApproveApplication(app.id)}
                />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="participation" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            View attendee registrations and speaker or volunteer participation for each event.
          </p>
          <EventParticipationTable
            records={participation}
            searchQuery={searchQuery}
            roleFilter={participationRoleFilter}
            onRoleFilterChange={setParticipationRoleFilter}
          />
        </TabsContent>

        <TabsContent value="past">
          <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {pastEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onViewDetails={() => viewEventDetails(event)}
                onEdit={() => openEditDialog(event)}
                onCancel={() => handleCancelEvent(event)}
              />
            ))}
            {pastEvents.length === 0 && (
              <div className="col-span-full text-center py-12">
                <Calendar className="mx-auto h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No event history</p>
                <p className="text-muted-foreground">
                  Completed, cancelled, and past-dated events will appear here.
                </p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
        </CardContent>
      </Card>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          {editingEventId && (
            <>
              <DialogHeader>
                <DialogTitle>Edit Event</DialogTitle>
                <DialogDescription>Update event details and recruitment settings</DialogDescription>
              </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-title">Event Title *</Label>
              <Input
                id="edit-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-description">Description *</Label>
              <Textarea
                id="edit-description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="edit-type">Event Type *</Label>
                <Select
                  value={editForm.type}
                  onValueChange={(value) => setEditForm({ ...editForm, type: value as EventType })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="conference">Conference</SelectItem>
                    <SelectItem value="workshop">Workshop</SelectItem>
                    <SelectItem value="seminar">Seminar</SelectItem>
                    <SelectItem value="webinar">Webinar</SelectItem>
                    <SelectItem value="social">Social</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-capacity">Capacity *</Label>
                <Input
                  id="edit-capacity"
                  type="number"
                  value={editForm.capacity}
                  onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-date">Start Date *</Label>
              <Input
                id="edit-date"
                type="date"
                min={getTodayDateString()}
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="edit-time">Start Time *</Label>
                <Input
                  id="edit-time"
                  type="time"
                  value={editForm.time}
                  onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-end-time">End Time *</Label>
                <Input
                  id="edit-end-time"
                  type="time"
                  value={editForm.endTime}
                  onChange={(e) => setEditForm({ ...editForm, endTime: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-location">Location *</Label>
              <Input
                id="edit-location"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="edit-recruitSpeakers"
                  checked={editForm.recruitSpeakers}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, recruitSpeakers: checked === true })
                  }
                />
                <Label htmlFor="edit-recruitSpeakers" className="font-normal">
                  Recruit speakers
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="edit-recruitVolunteers"
                  checked={editForm.recruitVolunteers}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, recruitVolunteers: checked === true })
                  }
                />
                <Label htmlFor="edit-recruitVolunteers" className="font-normal">
                  Recruit volunteers
                </Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">Cancel</Button>
            </DialogClose>
            <Button
              onClick={handleUpdateEvent}
              disabled={isUpdating || !isEventFormComplete(editForm)}
            >
              {isUpdating ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Application Details Dialog */}
      <Dialog open={applicationDetailsOpen} onOpenChange={setApplicationDetailsOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {selectedApplication && (
            <>
              <DialogHeader>
                <DialogTitle>{selectedApplication.eventTitle}</DialogTitle>
                <DialogDescription>
                  {getEventApplicationTypeLabel(selectedApplication.type)}
                  {" · "}
                  {selectedApplication.applicantName}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className={getEventApplicationTypeBadgeClass(selectedApplication.type)} variant="outline">
                    {getEventApplicationTypeLabel(selectedApplication.type)}
                  </Badge>
                  <Badge className={getStatusColor(selectedApplication.status)} variant="outline">
                    {selectedApplication.status.charAt(0).toUpperCase() + selectedApplication.status.slice(1)}
                  </Badge>
                </div>
                <div className="flex items-center gap-4">
                  <Avatar className="h-12 w-12">
                    <AvatarFallback className="bg-primary/10 text-primary">{selectedApplication.applicantName.split(" ").map((n) => n[0]).join("")}</AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-semibold">{selectedApplication.applicantName}</h3>
                    <p className="text-sm text-muted-foreground">{selectedApplication.applicantEmail}</p>
                    {selectedApplication.applicantPhone && (
                      <p className="text-sm text-muted-foreground">{selectedApplication.applicantPhone}</p>
                    )}
                    {selectedApplication.applicantInstitution && (
                      <p className="text-sm text-muted-foreground">{selectedApplication.applicantInstitution}</p>
                    )}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ProposalField label="Date" value={formatApplicationDate(selectedApplication.eventDate)} />
                  <ProposalField label="Time" value={selectedApplication.eventTime || "—"} />
                  <ProposalField label="Place" value={selectedApplication.eventLocation || "—"} />
                  <ProposalField label="Submitted" value={formatIsoDate(selectedApplication.submittedAt)} />
                </div>
                <ProposalDetails application={selectedApplication} />
                {selectedApplication.status === "rejected" && selectedApplication.rejectionReason && (
                  <div className="rounded-lg border border-red-500/30 p-4">
                    <p className="text-sm text-muted-foreground">Rejection reason</p>
                    <p className="mt-1 text-sm text-red-600">{selectedApplication.rejectionReason}</p>
                  </div>
                )}
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" type="button">Close</Button>
                </DialogClose>
                {selectedApplication.status === "pending" && (
                  <>
                    <Button variant="outline" className="text-red-600 border-red-500/50" onClick={() => openRejectDialog(selectedApplication)}>
                      <XCircle className="mr-2 h-4 w-4" />Reject
                    </Button>
                    <Button className="bg-green-600 hover:bg-green-700" onClick={() => handleApproveApplication(selectedApplication.id)}>
                      <CheckCircle className="mr-2 h-4 w-4" />Approve
                    </Button>
                  </>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Reject {rejectingApplication ? getEventApplicationTypeLabel(rejectingApplication.type) : "Application"}
            </DialogTitle>
            <DialogDescription>
              Provide a reason for rejecting this {rejectingApplication ? getEventApplicationTypeLabel(rejectingApplication.type).toLowerCase() : "application"}. The applicant will receive an automated email with this reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="eventRejectionReason">
              Rejection Reason <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="eventRejectionReason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why the application is being rejected..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">Cancel</Button>
            </DialogClose>
            <Button variant="destructive" onClick={handleRejectApplication} disabled={isRejecting}>
              {isRejecting ? "Rejecting..." : "Reject Application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
        </>
      )}

      <ConfirmDialog
        open={Boolean(eventToCancel)}
        onOpenChange={(open) => {
          if (!open) setEventToCancel(null)
        }}
        title="Cancel event"
        description={
          eventToCancel
            ? `Cancel "${eventToCancel.title}"? This cannot be undone.`
            : "Cancel this event? This cannot be undone."
        }
        confirmLabel="Cancel Event"
        confirming={isCancelling}
        confirmingLabel="Cancelling..."
        onConfirm={() => void confirmCancelEvent()}
      />
    </div>
  )
}

function formatApplicationDate(value?: string) {
  return formatIsoDate(value)
}

function ProposalField({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-medium break-words">{value || "—"}</p>
    </div>
  )
}

function ProposalDetails({ application }: { application: EventApplication }) {
  if (application.type === "new_event") {
    return (
      <div className="space-y-3">
        <ProposalField label="Proposed title" value={application.proposedTitle || application.eventTitle} />
        <ProposalField label="Description" value={application.proposedDescription || application.description || application.details} />
        <div className="grid gap-3 sm:grid-cols-2">
          <ProposalField label="Event type" value={application.proposedType || application.eventType} />
          <ProposalField label="Capacity" value={application.proposedCapacity ?? application.eventCapacity ?? "—"} />
          <ProposalField label="Recruit speakers" value={application.proposedRecruitSpeakers ? "Yes" : "No"} />
          <ProposalField label="Recruit volunteers" value={application.proposedRecruitVolunteers ? "Yes" : "No"} />
        </div>
      </div>
    )
  }

  if (application.type === "speaker") {
    return (
      <div className="space-y-3">
        <ProposalField label="Proposed topic" value={application.speakerTopic || application.description} />
        <ProposalField label="Bio" value={application.speakerBio} />
        <ProposalField label="Speaking experience" value={application.speakerExperience} />
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <ProposalField label="Preferred role" value={application.volunteerRole} />
      <ProposalField label="Availability" value={application.volunteerAvailability} />
      <ProposalField label="Relevant skills" value={application.volunteerSkills || application.description} />
    </div>
  )
}

function ApplicationCard({
  application,
  statusClassName,
  onView,
  onReject,
  onApprove,
}: {
  application: EventApplication
  statusClassName: string
  onView: () => void
  onReject: () => void
  onApprove: () => void
}) {
  return (
    <Card className="group overflow-hidden transition-all hover:border-primary/50 hover:shadow-lg">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <Badge className={getEventApplicationTypeBadgeClass(application.type)} variant="outline">
            {getEventApplicationTypeLabel(application.type)}
          </Badge>
          <Badge className={statusClassName} variant="outline">
            {application.status.charAt(0).toUpperCase() + application.status.slice(1)}
          </Badge>
        </div>
        <CardTitle className="line-clamp-2 text-lg">{application.eventTitle}</CardTitle>
        <CardDescription className="line-clamp-2">
          {application.description || application.details || application.applicantName}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4" />
            {formatApplicationDate(application.eventDate)}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            {application.eventTime || "—"}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4" />
            <span className="truncate">{application.eventLocation || "—"}</span>
          </div>
          <p className="text-muted-foreground">{application.applicantName}</p>
          <p className="truncate text-muted-foreground">{application.applicantEmail}</p>
          {application.applicantPhone ? (
            <p className="text-muted-foreground">{application.applicantPhone}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button variant="ghost" size="sm" className="ml-auto" onClick={onView}>
            <Eye className="mr-2 h-4 w-4" />
            View Proposal
          </Button>
          {application.status === "pending" && (
            <>
              <Button variant="outline" size="sm" className="text-red-600 border-red-500/50 hover:bg-red-500/10" onClick={onReject}>
                Reject
              </Button>
              <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={onApprove}>
                Approve
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

function EventCard({
  event,
  onViewDetails,
  onEdit,
  onCancel,
}: {
  event: Event
  onViewDetails: () => void
  onEdit: () => void
  onCancel: () => void
}) {
  const registrationPercentage = (event.registered / event.capacity) * 100

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all hover:border-primary/50 hover:shadow-lg">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <Badge className={eventTypeColors[event.type]}>{event.type}</Badge>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={onViewDetails}>
                <Eye className="mr-2 h-4 w-4" />View Details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={onEdit} disabled={event.status === "cancelled"}>
                <Edit className="mr-2 h-4 w-4" />Edit
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={onCancel}
                disabled={event.status === "cancelled"}
              >
                <Trash2 className="mr-2 h-4 w-4" />Cancel Event
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <CardTitle className="line-clamp-2 min-h-[3.5rem] text-lg leading-7">{event.title}</CardTitle>
        <CardDescription className="line-clamp-2 min-h-[2.5rem]">{event.description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="space-y-2 text-sm">
          <div className="flex h-5 items-center gap-2 text-muted-foreground">
            <Calendar className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {formatEventDate(event.date)}
            </span>
          </div>
          <div className="flex h-5 items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4 shrink-0" />
            <span className="truncate">{formatEventTimeRange(event.time, event.endTime)}</span>
          </div>
          <div className="flex h-5 items-center gap-2 text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            <span className="truncate">{event.location}</span>
          </div>
          <p className="min-h-10 text-muted-foreground line-clamp-2">{formatEventHostingLabel(event)}</p>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Registration</span>
            <span className="font-medium">{event.registered}/{event.capacity}</span>
          </div>
          <Progress value={registrationPercentage} className="h-2" />
        </div>
        <div className="mt-auto space-y-2 pt-2">
          <div className="flex min-h-6 flex-wrap items-center gap-2">
            {event.recruitSpeakers && (
              <Badge variant="outline" className="text-xs">
                <Mic className="mr-1 h-3 w-3" />
                Speakers
              </Badge>
            )}
            {event.recruitVolunteers && (
              <Badge variant="outline" className="text-xs">
                <HandHeart className="mr-1 h-3 w-3" />
                Volunteers
              </Badge>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <StatusBadge status={getEventDisplayStatus(event)} />
            <Button variant="ghost" size="sm" className="shrink-0" onClick={onViewDetails}>
              View Details
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function CalendarView({ events, onViewDetails }: { events: Event[]; onViewDetails: (event: Event) => void }) {
  const eventsByDate = events.reduce((acc, event) => {
    const date = event.date
    if (!acc[date]) acc[date] = []
    acc[date].push(event)
    return acc
  }, {} as Record<string, Event[]>)

  const sortedDates = Object.keys(eventsByDate).sort()

  return (
    <div className="space-y-4">
      {sortedDates.map((date) => (
        <Card key={date}>
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{formatEventDate(date)}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {eventsByDate[date].map((event) => (
                <div key={event.id} onClick={() => onViewDetails(event)} className="flex items-center gap-4 rounded-lg border border-border p-3 cursor-pointer hover:bg-muted/50 transition-colors">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{event.title}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>{formatEventTimeRange(event.time, event.endTime)}</span>
                      <span>•</span>
                      <span className="truncate">{event.location}</span>
                    </div>
                  </div>
                  <Badge className={eventTypeColors[event.type]}>{event.type}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
      {sortedDates.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <CalendarDays className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-lg font-medium">No events scheduled</p>
            <p className="text-muted-foreground">Create an event to see it in the calendar view</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
