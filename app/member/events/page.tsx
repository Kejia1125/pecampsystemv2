"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Event } from "@/lib/types"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Progress } from "@/components/ui/progress"
import { Calendar, Clock, MapPin, Users, CalendarDays, CheckCircle2, Mic, HandHeart, Plus, FileText, Send, LayoutGrid, Eye } from "lucide-react"
import { LoadingState } from "@/components/loading-state"
import { SearchBar } from "@/components/search-bar"
import { matchesSearchQuery } from "@/lib/member-search"
import {
  compareEventApplicationsByTime,
  compareEventsByDate,
  eventTypeColors,
  formatEventDate,
  formatEventHostingLabel,
  formatEventTimeRange,
  getEventApplicationTypeBadgeClass,
  getEventApplicationTypeLabel,
  isEventHostedByMember,
  isPecampHostedEvent,
} from "@/lib/event-utils"
import { isEventHistory } from "@/lib/event-history"
import { getEventDisplayStatus } from "@/lib/event-schedule"
import { StatusBadge } from "@/components/status-badge"
import {
  MemberEventRecruitmentActions,
  type MemberEventApplication,
} from "@/components/member-event-recruitment-actions"
import { toast } from "sonner"
import { formatIsoDate, formatIsoDateTime, getTodayDateString, isPastDate } from "@/lib/date-format"
import { PortalPageHeader } from "@/components/portal-page-header"
import { useMemberProfile } from "@/components/member-profile-provider"
import {
  getMemberActivityTypeLabel,
  type MemberActivityRecord,
} from "@/lib/member-engagement-types"
interface EventApplication extends MemberEventApplication {
  eventType?: string
  eventCapacity?: number | null
  proposedTitle?: string
  proposedDescription?: string
  proposedType?: string
  proposedDate?: string
  proposedTime?: string
  proposedEndTime?: string
  proposedLocation?: string
  proposedCapacity?: number | null
  proposedRecruitSpeakers?: boolean
  proposedRecruitVolunteers?: boolean
}

type HostedParticipationRecord = {
  id: string
  memberName: string
  institution: string
  role: "attendee" | "speaker" | "volunteer"
  status: string
  recordedAt: string
  details?: string
}

const VOLUNTEER_ROLE_LABELS: Record<string, string> = {
  registration: "Registration Desk",
  usher: "Usher/Guide",
  technical: "Technical Support",
  logistics: "Logistics",
  hospitality: "Hospitality",
  photography: "Photography/Media",
  general: "General Helper",
  other: "Other",
}

function volunteerRoleLabel(role?: string) {
  if (!role) return "—"
  return VOLUNTEER_ROLE_LABELS[role] ?? role
}

export default function MemberEventsPage() {
  const router = useRouter()
  const { profile } = useMemberProfile()
  const hasFullAccess = profile?.hasFullAccess !== false
  const [events, setEvents] = useState<Event[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [categoryFilter, setCategoryFilter] = useState<string>("all")
  const [hostFilter, setHostFilter] = useState<string>("all")
  const [viewMode, setViewMode] = useState<"grid" | "calendar">("grid")
  const [registeredEvents, setRegisteredEvents] = useState<string[]>([])
  const [applications, setApplications] = useState<EventApplication[]>([])
  const [selectedApplication, setSelectedApplication] = useState<EventApplication | null>(null)
  const [applicationDetailsOpen, setApplicationDetailsOpen] = useState(false)
  const [hostedParticipation, setHostedParticipation] = useState<HostedParticipationRecord[]>([])
  const [detailsEventId, setDetailsEventId] = useState<string | null>(null)
  const [applicationTypeFilter, setApplicationTypeFilter] = useState<
    "all" | "new_event" | "speaker" | "volunteer"
  >("all")
  const [isLoading, setIsLoading] = useState(true)
  const [participation, setParticipation] = useState<MemberActivityRecord[]>([])
  const [defaultTab, setDefaultTab] = useState("upcoming")
  
  // Dialog states
  const [showNewEventDialog, setShowNewEventDialog] = useState(false)
  const [showSpeakerDialog, setShowSpeakerDialog] = useState(false)
  const [showVolunteerDialog, setShowVolunteerDialog] = useState(false)
  const [applicationEvent, setApplicationEvent] = useState<Event | null>(null)
  
  // Form states
  const [newEventForm, setNewEventForm] = useState({
    title: "",
    description: "",
    type: "",
    date: "",
    time: "",
    endTime: "",
    location: "",
    capacity: "",
    recruitSpeakers: false,
    recruitVolunteers: false,
  })
  const [speakerForm, setSpeakerForm] = useState({ topic: "", bio: "", experience: "", phone: "" })
  const [volunteerForm, setVolunteerForm] = useState({ role: "", availability: "", skills: "", phone: "" })

  const loadEvents = async () => {
    try {
      const res = await fetch("/api/member/events")
      const data = await res.json()
      if (res.ok) {
        setEvents(data.events)
        setRegisteredEvents(data.registeredEventIds)
        setApplications(data.applications)
      }
      const engagementRes = await fetch("/api/member/engagement")
      const engagementData = await engagementRes.json()
      if (engagementRes.ok) {
        setParticipation(engagementData.participation ?? [])
      }
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    const tab = new URLSearchParams(window.location.search).get("tab")
    if (tab === "history") setDefaultTab("history")
  }, [])

  useEffect(() => {
    loadEvents()
  }, [])

  const filteredEvents = events.filter((event) => {
    const matchesSearch = matchesSearchQuery(searchTerm, [
      event.title,
      event.description,
      event.location,
      event.hostName,
      ...(event.coHosts ?? []),
    ])
    const matchesCategory = categoryFilter === "all" || event.type === categoryFilter
    const matchesHost =
      hostFilter === "all" ||
      (hostFilter === "pecamp" && isPecampHostedEvent(event)) ||
      (hostFilter === "other" && !isPecampHostedEvent(event))
    return matchesSearch && matchesCategory && matchesHost
  })

  const upcomingEvents = filteredEvents
    .filter((event) => !isEventHistory(event))
    .sort((a, b) => compareEventsByDate(a, b, "asc"))
  const pastEvents = filteredEvents
    .filter((event) => isEventHistory(event))
    .sort((a, b) => compareEventsByDate(a, b, "desc"))
  const myRegisteredEvents = filteredEvents
    .filter((e) => registeredEvents.includes(e.id))
    .sort((a, b) => compareEventsByDate(a, b, "asc"))
  const sortedApplications = [...applications].sort(compareEventApplicationsByTime)
  const visibleApplications = sortedApplications.filter(
    (app) => applicationTypeFilter === "all" || app.type === applicationTypeFilter
  )

  const isNewEventFormComplete = Boolean(
    newEventForm.title.trim() &&
      newEventForm.description.trim() &&
      newEventForm.type &&
      newEventForm.date &&
      newEventForm.time.trim() &&
      newEventForm.endTime.trim() &&
      newEventForm.location.trim()
  )

  const applyApplicationLocally = (application: EventApplication) => {
    setApplications((current) => {
      const withoutSameRole = current.filter((item) => {
        if (item.id === application.id) return false
        if (!item.id.startsWith("local-") && !application.id.startsWith("local-")) {
          return true
        }
        if (application.type === "new_event") {
          return !(
            item.type === "new_event" &&
            item.id.startsWith("local-") &&
            item.eventTitle === application.eventTitle
          )
        }
        return !(item.eventId === application.eventId && item.type === application.type)
      })
      return [application, ...withoutSameRole]
    })
  }

  const showApplicationList = () => {
    setApplicationTypeFilter("all")
    setDefaultTab("applications")
  }

  const handleApplicationSubmitted = (application: EventApplication) => {
    applyApplicationLocally(application)
    showApplicationList()
  }

  const openApplicationDetails = async (application: EventApplication) => {
    setSelectedApplication(application)
    setApplicationDetailsOpen(true)
    setHostedParticipation([])
    setDetailsEventId(application.eventId ?? null)
    try {
      const res = await fetch(`/api/member/events/applications/${application.id}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load application details")
      if (data.application) setSelectedApplication(data.application)
      setDetailsEventId(data.event?.id ?? data.application?.eventId ?? application.eventId ?? null)
      setHostedParticipation(Array.isArray(data.participation) ? data.participation : [])
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load application details")
    }
  }

  const removeApplicationLocally = (applicationId: string) => {
    setApplications((current) => current.filter((item) => item.id !== applicationId))
  }

  const handleRegister = async (eventId: string) => {
    try {
      const res = await fetch(`/api/member/events/${eventId}/register`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Registration failed")
      setRegisteredEvents((current) =>
        current.includes(eventId) ? current : [...current, eventId]
      )
      setEvents((current) =>
        current.map((event) =>
          event.id === eventId ? { ...event, registered: event.registered + 1 } : event
        )
      )
      toast.success("Successfully registered for the event!")
      await loadEvents()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed")
    }
  }

  const handleUnregister = async (eventId: string) => {
    const previousRegistered = registeredEvents
    const previousEvents = events
    setRegisteredEvents((current) => current.filter((id) => id !== eventId))
    setEvents((current) =>
      current.map((event) =>
        event.id === eventId
          ? { ...event, registered: Math.max(0, event.registered - 1) }
          : event
      )
    )
    toast.success("Registration cancelled")
    try {
      const res = await fetch(`/api/member/events/${eventId}/register`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to cancel registration")
      await loadEvents()
    } catch (err) {
      setRegisteredEvents(previousRegistered)
      setEvents(previousEvents)
      toast.error(err instanceof Error ? err.message : "Failed to cancel registration")
    }
  }

  const handleSubmitNewEvent = async () => {
    if (
      !newEventForm.title ||
      !newEventForm.description ||
      !newEventForm.date ||
      !newEventForm.time ||
      !newEventForm.endTime ||
      !newEventForm.location ||
      !newEventForm.type ||
      !newEventForm.capacity
    ) {
      toast.error("Please fill in all required fields (title, description, type, date, start time, end time, location, capacity)")
      return
    }
    if (isPastDate(newEventForm.date)) {
      toast.error("Event hosting cannot use a date that has already passed")
      return
    }
    const payload = {
      type: "new_event",
      title: newEventForm.title,
      description: newEventForm.description,
      proposedType: newEventForm.type,
      date: newEventForm.date,
      time: newEventForm.time,
      endTime: newEventForm.endTime,
      location: newEventForm.location,
      capacity: newEventForm.capacity ? Number(newEventForm.capacity) : undefined,
      recruitSpeakers: newEventForm.recruitSpeakers,
      recruitVolunteers: newEventForm.recruitVolunteers,
    }
    setNewEventForm({
      title: "",
      description: "",
      type: "",
      date: "",
      time: "",
      endTime: "",
      location: "",
      capacity: "",
      recruitSpeakers: false,
      recruitVolunteers: false,
    })
    setShowNewEventDialog(false)
    const optimistic: EventApplication = {
      id: `local-new-event-${Date.now()}`,
      eventTitle: payload.title,
      type: "new_event",
      status: "pending",
      submittedAt: new Date().toISOString(),
      details: `Type: ${payload.proposedType}, Location: ${payload.location}`,
      eventDate: payload.date,
      eventTime: formatEventTimeRange(payload.time, payload.endTime),
      eventLocation: payload.location,
      eventType: payload.proposedType,
      eventCapacity: payload.capacity ?? null,
    }
    handleApplicationSubmitted(optimistic)
    toast.success("Your application is successful and pending approval.")
    try {
      const res = await fetch("/api/member/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to submit application")
      applyApplicationLocally(data)
    } catch (err) {
      removeApplicationLocally(optimistic.id)
      toast.error(err instanceof Error ? err.message : "Failed to submit application")
    }
  }

  const handleSubmitSpeakerApplication = async () => {
    if (!speakerForm.topic || !speakerForm.phone.trim() || !applicationEvent) {
      toast.error("Please fill in all required fields")
      return
    }
    const payload = {
      type: "speaker",
      eventId: applicationEvent.id,
      topic: speakerForm.topic,
      bio: speakerForm.bio,
      experience: speakerForm.experience,
      phone: speakerForm.phone.trim(),
    }
    const optimistic: EventApplication = {
      id: `local-speaker-${applicationEvent.id}`,
      eventId: applicationEvent.id,
      eventTitle: applicationEvent.title,
      type: "speaker",
      status: "pending",
      submittedAt: new Date().toISOString(),
      details: speakerForm.topic,
      eventDate: applicationEvent.date,
      eventTime: formatEventTimeRange(applicationEvent.time, applicationEvent.endTime),
      eventLocation: applicationEvent.location,
      speakerTopic: speakerForm.topic,
      speakerBio: speakerForm.bio,
      speakerExperience: speakerForm.experience,
    }
    setSpeakerForm({ topic: "", bio: "", experience: "", phone: profile?.phone ?? "" })
    setShowSpeakerDialog(false)
    setApplicationEvent(null)
    handleApplicationSubmitted(optimistic)
    toast.success("Your application is successful and pending approval.")
    try {
      const res = await fetch("/api/member/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to submit application")
      applyApplicationLocally(data)
    } catch (err) {
      removeApplicationLocally(optimistic.id)
      toast.error(err instanceof Error ? err.message : "Failed to submit application")
    }
  }

  const handleSubmitVolunteerApplication = async () => {
    if (!volunteerForm.role || !volunteerForm.phone.trim() || !applicationEvent) {
      toast.error("Please fill in all required fields")
      return
    }
    const payload = {
      type: "volunteer",
      eventId: applicationEvent.id,
      role: volunteerForm.role,
      availability: volunteerForm.availability,
      skills: volunteerForm.skills,
      phone: volunteerForm.phone.trim(),
    }
    const optimistic: EventApplication = {
      id: `local-volunteer-${applicationEvent.id}`,
      eventId: applicationEvent.id,
      eventTitle: applicationEvent.title,
      type: "volunteer",
      status: "pending",
      submittedAt: new Date().toISOString(),
      details: volunteerForm.role,
      eventDate: applicationEvent.date,
      eventTime: formatEventTimeRange(applicationEvent.time, applicationEvent.endTime),
      eventLocation: applicationEvent.location,
      volunteerRole: volunteerForm.role,
      volunteerAvailability: volunteerForm.availability,
      volunteerSkills: volunteerForm.skills,
    }
    setVolunteerForm({ role: "", availability: "", skills: "", phone: profile?.phone ?? "" })
    setShowVolunteerDialog(false)
    setApplicationEvent(null)
    handleApplicationSubmitted(optimistic)
    toast.success("Your application is successful and pending approval.")
    try {
      const res = await fetch("/api/member/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to submit application")
      applyApplicationLocally(data)
    } catch (err) {
      removeApplicationLocally(optimistic.id)
      toast.error(err instanceof Error ? err.message : "Failed to submit application")
    }
  }

  const formatDate = (dateString: string) => formatIsoDate(dateString)

  const getStatusColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-green-500/10 text-green-600 border-green-500/20"
      case "rejected": return "bg-red-500/10 text-red-600 border-red-500/20"
      default: return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20"
    }
  }

  const EventListing = ({ events }: { events: Event[] }) =>
    viewMode === "calendar" ? (
      <MemberCalendarView
        events={events}
        onViewDetails={(event) => router.push(`/member/events/${event.id}`)}
      />
    ) : (
      <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <EventCard key={event.id} event={event} />
        ))}
      </div>
    )

  const EventCard = ({ event }: { event: Event }) => {
    const isRegistered = registeredEvents.includes(event.id)
    const isFull = event.registered >= event.capacity
    const registrationPercentage = event.capacity
      ? (event.registered / event.capacity) * 100
      : 0
    const canAct = hasFullAccess && !isEventHistory(event)
    const hostedByMe = isEventHostedByMember(event, profile)

    return (
      <Card
        className={`group flex h-full flex-col overflow-hidden transition-all hover:border-primary/50 hover:shadow-lg ${
          hostedByMe ? "border-primary/60 bg-primary/5" : ""
        }`}
      >
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={eventTypeColors[event.type] ?? eventTypeColors.other}>
                {event.type}
              </Badge>
              {hostedByMe ? (
                <Badge className="border-primary/30 bg-primary/10 text-primary hover:bg-primary/10">
                  Hosted by you
                </Badge>
              ) : null}
            </div>
            {isRegistered && (
              <Badge variant="outline" className="border-green-500/50 text-green-600">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Registered
              </Badge>
            )}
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
            {canAct && (event.recruitSpeakers || event.recruitVolunteers) ? (
              <MemberEventRecruitmentActions
                event={event}
                applications={applications}
                onApplied={handleApplicationSubmitted}
                onApplyFailed={removeApplicationLocally}
              />
            ) : canAct ? null : (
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
            )}
            <div className="flex items-center justify-between gap-2">
              <StatusBadge status={getEventDisplayStatus(event)} />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button variant="ghost" size="sm" className="shrink-0" asChild>
                  <Link href={`/member/events/${event.id}`}>View Details</Link>
                </Button>
                {canAct && (
                  isRegistered ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleUnregister(event.id)}
                      className="text-destructive hover:text-destructive"
                    >
                      Cancel
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      disabled={isFull}
                      onClick={() => handleRegister(event.id)}
                    >
                      {isFull ? "Full" : "Register"}
                    </Button>
                  )
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  const MemberCalendarView = ({
    events,
    onViewDetails,
  }: {
    events: Event[]
    onViewDetails: (event: Event) => void
  }) => {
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
              <CardTitle className="flex items-center gap-2 text-lg">
                <Calendar className="h-5 w-5" />
                {formatEventDate(date)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {eventsByDate[date].map((event) => {
                  const hostedByMe = isEventHostedByMember(event, profile)
                  return (
                  <div
                    key={event.id}
                    onClick={() => onViewDetails(event)}
                    className={`flex cursor-pointer items-center gap-4 rounded-lg border p-3 transition-colors hover:bg-muted/50 ${
                      hostedByMe ? "border-primary/60 bg-primary/5" : "border-border"
                    }`}
                  >
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{event.title}</p>
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <span>{formatEventTimeRange(event.time, event.endTime)}</span>
                        <span>•</span>
                        <span className="truncate">{event.location}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      {hostedByMe ? (
                        <Badge className="border-primary/30 bg-primary/10 text-primary hover:bg-primary/10">
                          Hosted by you
                        </Badge>
                      ) : null}
                      <Badge className={eventTypeColors[event.type] ?? eventTypeColors.other}>
                        {event.type}
                      </Badge>
                    </div>
                  </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    )
  }

  if (isLoading) {
    return (
      <LoadingState message="Loading events..." />
    )
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Events"
        description={
          hasFullAccess
            ? undefined
            : "View upcoming and past events. Renew your membership to register or apply."
        }
        actions={
          hasFullAccess ? (
            <Button onClick={() => setShowNewEventDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Propose New Event
            </Button>
          ) : null
        }
      />

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              Event Records
            </CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row">
              <SearchBar
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Search events..."
                className="sm:w-[360px]"
              />
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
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
              <Select value={hostFilter} onValueChange={setHostFilter}>
                <SelectTrigger className="w-full sm:w-[180px]">
                  <SelectValue placeholder="Host" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Hosts</SelectItem>
                  <SelectItem value="pecamp">PECAMP</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
              <div className="flex gap-1 rounded-lg border border-border p-1">
                <Button variant={viewMode === "grid" ? "secondary" : "ghost"} size="sm" onClick={() => setViewMode("grid")}>
                  <LayoutGrid className="h-4 w-4" />
                </Button>
                <Button variant={viewMode === "calendar" ? "secondary" : "ghost"} size="sm" onClick={() => setViewMode("calendar")}>
                  <CalendarDays className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
      {/* Event Tabs */}
      <Tabs value={defaultTab} onValueChange={setDefaultTab} className="space-y-4">
        <TabsList className="h-auto w-full flex-wrap justify-start">
          <TabsTrigger value="upcoming" className="gap-2">
            <CalendarDays className="h-4 w-4" />
            Upcoming ({upcomingEvents.length})
          </TabsTrigger>
          <TabsTrigger value="past" className="gap-2">
            <Clock className="h-4 w-4" />
            Past ({pastEvents.length})
          </TabsTrigger>
          <TabsTrigger value="registered" className="gap-2">
            <CheckCircle2 className="h-4 w-4" />
            My Registrations ({myRegisteredEvents.length})
          </TabsTrigger>
          <TabsTrigger value="applications" className="gap-2">
            <FileText className="h-4 w-4" />
            Contribution Applications ({applications.length})
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <Users className="h-4 w-4" />
            Participation History ({participation.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="space-y-4">
          {upcomingEvents.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CalendarDays className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No upcoming events</p>
                <p className="text-sm text-muted-foreground">Check back later for new events</p>
              </CardContent>
            </Card>
          ) : (
            <EventListing events={upcomingEvents} />
          )}
        </TabsContent>

        <TabsContent value="past" className="space-y-4">
          {pastEvents.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <Calendar className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No past events</p>
                <p className="text-sm text-muted-foreground">Past events will appear here</p>
              </CardContent>
            </Card>
          ) : (
            <EventListing events={pastEvents} />
          )}
        </TabsContent>

        <TabsContent value="registered" className="space-y-4">
          {myRegisteredEvents.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No registrations yet</p>
                <p className="text-sm text-muted-foreground">
                  {hasFullAccess
                    ? "Browse upcoming events and register to participate"
                    : "Browse upcoming events from the Upcoming tab"}
                </p>
              </CardContent>
            </Card>
          ) : (
            <EventListing events={myRegisteredEvents} />
          )}
        </TabsContent>

        <TabsContent value="applications" className="space-y-4">
          <Tabs
            value={applicationTypeFilter}
            onValueChange={(value) =>
              setApplicationTypeFilter(
                value as "all" | "new_event" | "speaker" | "volunteer"
              )
            }
          >
            <TabsList className="flex h-auto flex-wrap">
              <TabsTrigger value="all" className="gap-2">
                <LayoutGrid className="h-4 w-4" />
                All ({applications.length})
              </TabsTrigger>
              <TabsTrigger value="new_event" className="gap-2">
                <CalendarDays className="h-4 w-4" />
                Event Hosting ({applications.filter((app) => app.type === "new_event").length})
              </TabsTrigger>
              <TabsTrigger value="speaker" className="gap-2">
                <Mic className="h-4 w-4" />
                Speaker Applications ({applications.filter((app) => app.type === "speaker").length})
              </TabsTrigger>
              <TabsTrigger value="volunteer" className="gap-2">
                <HandHeart className="h-4 w-4" />
                Volunteer Applications ({applications.filter((app) => app.type === "volunteer").length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {visibleApplications.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileText className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No applications yet</p>
                <p className="text-sm text-muted-foreground">
                  {applicationTypeFilter === "new_event"
                    ? "Your event hosting applications will appear here"
                    : applicationTypeFilter === "speaker"
                      ? "Your speaker applications will appear here"
                      : applicationTypeFilter === "volunteer"
                        ? "Your volunteer applications will appear here"
                        : "Your event hosting, speaker, and volunteer applications will appear here"}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visibleApplications.map((app) => (
                <Card key={app.id} className="flex h-full flex-col overflow-hidden transition-all hover:border-primary/50 hover:shadow-lg">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <Badge className={getEventApplicationTypeBadgeClass(app.type)} variant="outline">
                        {getEventApplicationTypeLabel(app.type)}
                      </Badge>
                      <Badge className={getStatusColor(app.status)} variant="outline">
                        {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                      </Badge>
                    </div>
                    <CardTitle className="line-clamp-2 min-h-[3.5rem] text-lg leading-7">
                      {app.eventTitle || "New Event Proposal"}
                    </CardTitle>
                    <CardDescription className="line-clamp-2 min-h-[2.5rem]">
                      {app.type === "speaker"
                        ? app.speakerTopic || app.details || "Speaker application"
                        : app.type === "volunteer"
                          ? `Role: ${volunteerRoleLabel(app.volunteerRole || app.details)}`
                          : app.details || "Event hosting proposal"}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      {app.eventDate ? formatDate(app.eventDate) : "—"}
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      {app.eventTime || "—"}
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      <span className="truncate">{app.eventLocation || "—"}</span>
                    </div>
                    {app.type === "speaker" && (
                      <div className="space-y-1 rounded-lg border bg-muted/30 p-3">
                        <p><span className="text-muted-foreground">Topic:</span> {app.speakerTopic || app.details || "—"}</p>
                        <p className="line-clamp-2"><span className="text-muted-foreground">Bio:</span> {app.speakerBio || "—"}</p>
                        <p className="line-clamp-2"><span className="text-muted-foreground">Experience:</span> {app.speakerExperience || "—"}</p>
                      </div>
                    )}
                    {app.type === "volunteer" && (
                      <div className="space-y-1 rounded-lg border bg-muted/30 p-3">
                        <p><span className="text-muted-foreground">Role:</span> {volunteerRoleLabel(app.volunteerRole || app.details)}</p>
                        <p><span className="text-muted-foreground">Availability:</span> {app.volunteerAvailability || "—"}</p>
                        <p className="line-clamp-2"><span className="text-muted-foreground">Skills:</span> {app.volunteerSkills || "—"}</p>
                      </div>
                    )}
                    {app.status === "rejected" && app.rejectionReason && (
                      <p className="text-sm text-red-600">Reason: {app.rejectionReason}</p>
                    )}
                    <p className="mt-auto text-xs text-muted-foreground">
                      Submitted {formatIsoDateTime(app.submittedAt)}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => void openApplicationDetails(app)}
                    >
                      <Eye className="mr-2 h-4 w-4" />
                      View Details
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          {participation.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground/50" />
                <p className="mt-4 text-lg font-medium">No participation history yet</p>
                <p className="text-sm text-muted-foreground">
                  Registered events, speaker roles, volunteer roles, and organised events will appear here.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {[...participation]
                .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
                .map((activity) => (
                <div
                  key={`${activity.type}-${activity.id}`}
                  className="flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{activity.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {getMemberActivityTypeLabel(activity.type)}
                      {activity.date ? ` · ${formatIsoDate(activity.date)}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="w-fit capitalize">
                      {activity.status.replaceAll("_", " ")}
                    </Badge>
                    {activity.eventId ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/member/events/${activity.eventId}`}>
                          View Event Details
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDefaultTab("past")}
                      >
                        View Event Details
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
        </CardContent>
      </Card>

      <Dialog
        open={applicationDetailsOpen}
        onOpenChange={(open) => {
          setApplicationDetailsOpen(open)
          if (!open) {
            setSelectedApplication(null)
            setHostedParticipation([])
            setDetailsEventId(null)
          }
        }}
      >
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          {selectedApplication && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {selectedApplication.eventTitle || selectedApplication.proposedTitle || "Application details"}
                </DialogTitle>
                <DialogDescription>
                  {getEventApplicationTypeLabel(selectedApplication.type)}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  <Badge className={getEventApplicationTypeBadgeClass(selectedApplication.type)} variant="outline">
                    {getEventApplicationTypeLabel(selectedApplication.type)}
                  </Badge>
                  <Badge className={getStatusColor(selectedApplication.status)} variant="outline">
                    {selectedApplication.status.charAt(0).toUpperCase() + selectedApplication.status.slice(1)}
                  </Badge>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">Date</p>
                    <p className="mt-1 font-medium">
                      {selectedApplication.eventDate ? formatDate(selectedApplication.eventDate) : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">Time</p>
                    <p className="mt-1 font-medium">{selectedApplication.eventTime || "—"}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">Place</p>
                    <p className="mt-1 font-medium">{selectedApplication.eventLocation || "—"}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">Submitted</p>
                    <p className="mt-1 font-medium">
                      {formatDate(selectedApplication.submittedAt)}
                    </p>
                  </div>
                </div>
                {selectedApplication.type === "new_event" && (
                  <div className="space-y-3">
                    <div className="rounded-lg border p-3">
                      <p className="text-sm text-muted-foreground">Description</p>
                      <p className="mt-1 text-sm leading-6">
                        {selectedApplication.proposedDescription || selectedApplication.details || "—"}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-lg border p-3">
                        <p className="text-sm text-muted-foreground">Event type</p>
                        <p className="mt-1 font-medium capitalize">
                          {selectedApplication.proposedType || selectedApplication.eventType || "—"}
                        </p>
                      </div>
                      <div className="rounded-lg border p-3">
                        <p className="text-sm text-muted-foreground">Capacity</p>
                        <p className="mt-1 font-medium">
                          {selectedApplication.proposedCapacity ?? selectedApplication.eventCapacity ?? "—"}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                {selectedApplication.type === "speaker" && (
                  <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
                    <p><span className="text-muted-foreground">Topic:</span> {selectedApplication.speakerTopic || selectedApplication.details || "—"}</p>
                    <p><span className="text-muted-foreground">Bio:</span> {selectedApplication.speakerBio || "—"}</p>
                    <p><span className="text-muted-foreground">Experience:</span> {selectedApplication.speakerExperience || "—"}</p>
                  </div>
                )}
                {selectedApplication.type === "volunteer" && (
                  <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
                    <p><span className="text-muted-foreground">Role:</span> {volunteerRoleLabel(selectedApplication.volunteerRole || selectedApplication.details)}</p>
                    <p><span className="text-muted-foreground">Availability:</span> {selectedApplication.volunteerAvailability || "—"}</p>
                    <p><span className="text-muted-foreground">Skills:</span> {selectedApplication.volunteerSkills || "—"}</p>
                  </div>
                )}
                {selectedApplication.status === "rejected" && selectedApplication.rejectionReason && (
                  <p className="text-sm text-red-600">Reason: {selectedApplication.rejectionReason}</p>
                )}
                {selectedApplication.type === "new_event" && selectedApplication.status === "approved" && (
                  <div className="space-y-3">
                    <h3 className="font-medium">Participation history</h3>
                    {hostedParticipation.length === 0 ? (
                      <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                        No participation records yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {hostedParticipation.map((record) => (
                          <div
                            key={record.id}
                            className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div>
                              <p className="font-medium">{record.memberName}</p>
                              <p className="text-sm text-muted-foreground">
                                {record.institution || "—"}
                                {record.details ? ` · ${record.details}` : ""}
                              </p>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <Badge variant="outline" className="capitalize">{record.role}</Badge>
                              <Badge variant="outline" className="capitalize">{record.status.replaceAll("_", " ")}</Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" type="button" onClick={() => setApplicationDetailsOpen(false)}>
                  Close
                </Button>
                {detailsEventId ? (
                  <Button asChild>
                    <Link href={`/member/events/${detailsEventId}`}>Open event page</Link>
                  </Button>
                ) : null}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* New Event Dialog */}
      <Dialog open={showNewEventDialog} onOpenChange={setShowNewEventDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Propose New Event</DialogTitle>
            <DialogDescription>Fill in the details to propose a new event</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="event-title">Event Title *</Label>
              <Input
                id="event-title"
                placeholder="Enter event title"
                value={newEventForm.title}
                onChange={(e) => setNewEventForm({ ...newEventForm, title: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-desc">Description *</Label>
              <Textarea
                id="event-desc"
                placeholder="Describe the event..."
                value={newEventForm.description}
                onChange={(e) => setNewEventForm({ ...newEventForm, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="event-type">Event Type *</Label>
                <Select value={newEventForm.type} onValueChange={(v) => setNewEventForm({ ...newEventForm, type: v })}>
                  <SelectTrigger id="event-type">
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
                <Label htmlFor="event-capacity">Capacity *</Label>
                <Input
                  id="event-capacity"
                  type="number"
                  placeholder="100"
                  value={newEventForm.capacity}
                  onChange={(e) => setNewEventForm({ ...newEventForm, capacity: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-date">Start Date *</Label>
              <Input
                id="event-date"
                type="date"
                min={getTodayDateString()}
                value={newEventForm.date}
                onChange={(e) => setNewEventForm({ ...newEventForm, date: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="event-time">Start Time *</Label>
                <Input
                  id="event-time"
                  type="time"
                  value={newEventForm.time}
                  onChange={(e) => setNewEventForm({ ...newEventForm, time: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="event-end-time">End Time *</Label>
                <Input
                  id="event-end-time"
                  type="time"
                  value={newEventForm.endTime}
                  onChange={(e) => setNewEventForm({ ...newEventForm, endTime: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="event-location">Location *</Label>
              <Input
                id="event-location"
                placeholder="Enter venue or online link"
                value={newEventForm.location}
                onChange={(e) => setNewEventForm({ ...newEventForm, location: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="propose-recruitSpeakers"
                  checked={newEventForm.recruitSpeakers}
                  onCheckedChange={(checked) =>
                    setNewEventForm({ ...newEventForm, recruitSpeakers: checked === true })
                  }
                />
                <Label htmlFor="propose-recruitSpeakers" className="font-normal">
                  Recruit speakers for this event
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="propose-recruitVolunteers"
                  checked={newEventForm.recruitVolunteers}
                  onCheckedChange={(checked) =>
                    setNewEventForm({ ...newEventForm, recruitVolunteers: checked === true })
                  }
                />
                <Label htmlFor="propose-recruitVolunteers" className="font-normal">
                  Recruit volunteers for this event
                </Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setShowNewEventDialog(false)}>Cancel</Button>
            <Button onClick={handleSubmitNewEvent} disabled={!isNewEventFormComplete}>
              <Send className="mr-2 h-4 w-4" />
              Submit Proposal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Speaker Application Dialog */}
      <Dialog open={showSpeakerDialog} onOpenChange={setShowSpeakerDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-primary" />
              Apply as Speaker
            </DialogTitle>
            <DialogDescription>
              {applicationEvent
                ? `Speaker applications require approval. Apply to speak at: ${applicationEvent.title}`
                : "Speaker applications require admin approval."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="speaker-topic">Proposed Topic *</Label>
              <Input
                id="speaker-topic"
                placeholder="What would you like to speak about?"
                value={speakerForm.topic}
                onChange={(e) => setSpeakerForm({ ...speakerForm, topic: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="speaker-phone">Contact Number *</Label>
              <Input
                id="speaker-phone"
                placeholder="Phone number for contact"
                value={speakerForm.phone}
                onChange={(e) => setSpeakerForm({ ...speakerForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="speaker-bio">Brief Bio</Label>
              <Textarea
                id="speaker-bio"
                placeholder="Tell us about yourself and your expertise"
                value={speakerForm.bio}
                onChange={(e) => setSpeakerForm({ ...speakerForm, bio: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="speaker-exp">Speaking Experience</Label>
              <Textarea
                id="speaker-exp"
                placeholder="Previous speaking engagements or relevant experience"
                value={speakerForm.experience}
                onChange={(e) => setSpeakerForm({ ...speakerForm, experience: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setShowSpeakerDialog(false)}>Cancel</Button>
            <Button
              onClick={handleSubmitSpeakerApplication}
              disabled={!speakerForm.topic.trim() || !speakerForm.phone.trim()}
            >
              <Send className="mr-2 h-4 w-4" />
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Volunteer Application Dialog */}
      <Dialog open={showVolunteerDialog} onOpenChange={setShowVolunteerDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HandHeart className="h-5 w-5 text-primary" />
              Apply as Volunteer
            </DialogTitle>
            <DialogDescription>
              {applicationEvent
                ? `Volunteer applications require approval. Volunteer for: ${applicationEvent.title}`
                : "Volunteer applications require admin approval."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="volunteer-role">Preferred Role *</Label>
              <Select value={volunteerForm.role} onValueChange={(v) => setVolunteerForm({ ...volunteerForm, role: v })}>
                <SelectTrigger id="volunteer-role">
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="registration">Registration Desk</SelectItem>
                  <SelectItem value="usher">Usher/Guide</SelectItem>
                  <SelectItem value="technical">Technical Support</SelectItem>
                  <SelectItem value="hospitality">Hospitality</SelectItem>
                  <SelectItem value="photography">Photography/Media</SelectItem>
                  <SelectItem value="general">General Helper</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="volunteer-phone">Contact Number *</Label>
              <Input
                id="volunteer-phone"
                placeholder="Phone number for contact"
                value={volunteerForm.phone}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="volunteer-availability">Availability</Label>
              <Input
                id="volunteer-availability"
                placeholder="e.g., Full day, Morning only"
                value={volunteerForm.availability}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, availability: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="volunteer-skills">Relevant Skills</Label>
              <Textarea
                id="volunteer-skills"
                placeholder="Any skills or experience relevant to volunteering"
                value={volunteerForm.skills}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, skills: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setShowVolunteerDialog(false)}>Cancel</Button>
            <Button
              onClick={handleSubmitVolunteerApplication}
              disabled={!volunteerForm.role || !volunteerForm.phone.trim()}
            >
              <Send className="mr-2 h-4 w-4" />
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
