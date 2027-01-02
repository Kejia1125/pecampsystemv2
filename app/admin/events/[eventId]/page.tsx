"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CheckCircle, Edit, HandHeart, Mic, Trash2, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { LoadingState } from "@/components/loading-state"
import { EventDetailsSection, EventDetailsView } from "@/components/event-details-view"
import {
  EventParticipationTable,
  type EventParticipationRecord,
} from "@/components/admin-event-participation"
import { getEventApplicationTypeLabel, toTimeInputValue } from "@/lib/event-utils"
import type { Event, EventType } from "@/lib/types"
import { toast } from "sonner"

type EventRoleApplication = {
  id: string
  eventId?: string
  type: string
  status: string
  applicantName: string
  applicantEmail: string
  applicantPhone?: string
  rejectionReason?: string
  details?: string
  speakerTopic?: string
  speakerBio?: string
  speakerExperience?: string
  volunteerRole?: string
  volunteerAvailability?: string
  volunteerSkills?: string
}

function isReviewableRoleApplication(application: EventRoleApplication) {
  return (
    (application.type === "speaker" || application.type === "volunteer") &&
    application.status === "pending"
  )
}

type PendingEventUpdate = {
  id: string
  hostName: string
  status: string
  title: string
  description: string
  type: string
  date: string
  time: string
  endTime: string
  location: string
  capacity: number
  recruitSpeakers: boolean
  recruitVolunteers: boolean
  submittedAt: string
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

export default function AdminEventDetailsPage() {
  const params = useParams<{ eventId: string }>()
  const eventId = params.eventId
  const [event, setEvent] = React.useState<Event | null>(null)
  const [pendingUpdate, setPendingUpdate] = React.useState<PendingEventUpdate | null>(null)
  const [participation, setParticipation] = React.useState<EventParticipationRecord[]>([])
  const [applications, setApplications] = React.useState<EventRoleApplication[]>([])
  const [searchQuery, setSearchQuery] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<"all" | EventParticipationRecord["role"]>("all")
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [editDialogOpen, setEditDialogOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState<EventFormState>(emptyEventForm())
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [cancelOpen, setCancelOpen] = React.useState(false)
  const [isCancelling, setIsCancelling] = React.useState(false)
  const [rejectDialogOpen, setRejectDialogOpen] = React.useState(false)
  const [rejectingApplication, setRejectingApplication] =
    React.useState<EventRoleApplication | null>(null)
  const [rejectionReason, setRejectionReason] = React.useState("")
  const [isRejecting, setIsRejecting] = React.useState(false)
  const [reviewingApplicationId, setReviewingApplicationId] = React.useState<string | null>(
    null
  )
  const [approveUpdateOpen, setApproveUpdateOpen] = React.useState(false)
  const [rejectUpdateOpen, setRejectUpdateOpen] = React.useState(false)
  const [updateRejectionReason, setUpdateRejectionReason] = React.useState("")
  const [notifyMethod, setNotifyMethod] = React.useState("none")
  const [notifyMessage, setNotifyMessage] = React.useState("")
  const [isReviewingUpdate, setIsReviewingUpdate] = React.useState(false)

  const loadEvent = React.useCallback(async () => {
    try {
      const [eventRes, participationRes, applicationsRes] = await Promise.all([
        fetch(`/api/admin/events/${eventId}`, { credentials: "include" }),
        fetch(`/api/admin/events/participation?eventId=${encodeURIComponent(eventId)}`, {
          credentials: "include",
        }),
        fetch("/api/admin/events/applications", { credentials: "include" }),
      ])
      const eventData = await eventRes.json()
      const participationData = await participationRes.json()
      const applicationsData = await applicationsRes.json()
      if (!eventRes.ok) throw new Error(eventData.error ?? "Failed to load event")
      setEvent(eventData)
      setPendingUpdate(eventData.pendingUpdate ?? null)
      setParticipation(
        participationRes.ok && Array.isArray(participationData.records)
          ? participationData.records
          : []
      )
      setApplications(
        applicationsRes.ok && Array.isArray(applicationsData)
          ? applicationsData.filter(
              (application: EventRoleApplication) =>
                application.eventId === eventId &&
                (application.type === "speaker" || application.type === "volunteer")
            )
          : []
      )
      setError(null)
    } catch (err) {
      setEvent(null)
      setError(err instanceof Error ? err.message : "Failed to load event")
    } finally {
      setIsLoading(false)
    }
  }, [eventId])

  React.useEffect(() => {
    void loadEvent()
  }, [loadEvent])

  const openEditDialog = () => {
    if (!event) return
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

  const handleUpdateEvent = async () => {
    if (!event || !isEventFormComplete(editForm)) {
      toast.error("Please fill in all required fields")
      return
    }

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
    setEditDialogOpen(false)
    setIsUpdating(true)
    try {
      const res = await fetch(`/api/admin/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update event")
      await loadEvent()
      toast.success("Event updated successfully!")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update event")
    } finally {
      setIsUpdating(false)
    }
  }

  const toggleRecruitment = async (
    field: "recruitSpeakers" | "recruitVolunteers",
    value: boolean
  ) => {
    if (!event) return
    const previous = event
    setEvent({ ...event, [field]: value })
    try {
      const res = await fetch(`/api/admin/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [field]: value }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update event")
      await loadEvent()
      toast.success(value ? "Recruitment opened" : "Recruitment closed")
    } catch (err) {
      setEvent(previous)
      toast.error(err instanceof Error ? err.message : "Failed to update event")
    }
  }

  const handleApproveApplication = async (applicationId: string) => {
    const previousApplications = applications
    setApplications((current) =>
      current.map((application) =>
        application.id === applicationId
          ? { ...application, status: "approved" }
          : application
      )
    )
    setReviewingApplicationId(applicationId)
    try {
      const res = await fetch(`/api/admin/events/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ status: "approved" }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to approve application")
      await loadEvent()
      toast.success("Application approved successfully!")
    } catch (err) {
      setApplications(previousApplications)
      toast.error(err instanceof Error ? err.message : "Failed to approve application")
    } finally {
      setReviewingApplicationId(null)
    }
  }

  const openRejectDialog = (application: EventRoleApplication) => {
    setRejectingApplication(application)
    setRejectionReason("")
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
    setRejectDialogOpen(false)
    setRejectingApplication(null)
    setRejectionReason("")
    setIsRejecting(true)
    setReviewingApplicationId(applicationId)
    try {
      const res = await fetch(`/api/admin/events/applications/${applicationId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: "rejected",
          rejectionReason: reason,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to reject application")
      await loadEvent()
      toast.success("Application rejected and email sent")
    } catch (err) {
      setApplications(previousApplications)
      toast.error(err instanceof Error ? err.message : "Failed to reject application")
    } finally {
      setIsRejecting(false)
      setReviewingApplicationId(null)
    }
  }

  const handleApprovePendingUpdate = async () => {
    if (!pendingUpdate) return
    setIsReviewingUpdate(true)
    try {
      const res = await fetch(`/api/admin/events/updates/${pendingUpdate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: "approved",
          notifyMethod,
          notifyMessage,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to approve event changes")
      setApproveUpdateOpen(false)
      await loadEvent()
      toast.success(
        notifyMethod === "none"
          ? "Event changes approved"
          : "Event changes approved and participants notified"
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve event changes")
    } finally {
      setIsReviewingUpdate(false)
    }
  }

  const handleRejectPendingUpdate = async () => {
    if (!pendingUpdate) return
    if (!updateRejectionReason.trim()) {
      toast.error("A rejection reason is required")
      return
    }
    setIsReviewingUpdate(true)
    try {
      const res = await fetch(`/api/admin/events/updates/${pendingUpdate.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          status: "rejected",
          rejectionReason: updateRejectionReason.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to reject event changes")
      setRejectUpdateOpen(false)
      setUpdateRejectionReason("")
      await loadEvent()
      toast.success("Event changes rejected")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject event changes")
    } finally {
      setIsReviewingUpdate(false)
    }
  }

  const confirmCancelEvent = async () => {
    if (!event) return
    const previous = event
    setEvent({ ...event, status: "cancelled" })
    setCancelOpen(false)
    setIsCancelling(true)
    toast.success("Event cancelled successfully")
    try {
      const res = await fetch(`/api/admin/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to cancel event")
      await loadEvent()
    } catch (err) {
      setEvent(previous)
      toast.error(err instanceof Error ? err.message : "Failed to cancel event")
    } finally {
      setIsCancelling(false)
    }
  }

  if (isLoading) {
    return (
      <LoadingState message="Loading event..." />
    )
  }

  if (!event) {
    return (
      <div className="space-y-4">
        <p className="text-lg font-medium">{error ?? "Event not found"}</p>
        <Button variant="outline" asChild>
          <Link href="/admin/events">Back to events</Link>
        </Button>
      </div>
    )
  }

  const canManage = event.status !== "cancelled" && event.status !== "completed"

  return (
    <div className="space-y-6">
      <EventDetailsView
        event={event}
        backHref="/admin/events"
        actions={
          event.status !== "cancelled" ? (
            <>
              <Button variant="outline" className="w-full" onClick={openEditDialog}>
                <Edit className="mr-2 h-4 w-4" />
                Edit Event
              </Button>
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setCancelOpen(true)}
                disabled={isCancelling}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {isCancelling ? "Cancelling..." : "Cancel Event"}
              </Button>
            </>
          ) : null
        }
      >
        <div className="space-y-4 rounded-xl border border-border p-4">
          <p className="text-sm font-medium">Recruitment</p>
          {canManage ? (
            <>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <Mic className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Recruit Speakers</p>
                    <p className="text-xs text-muted-foreground">Allow members to apply as speakers</p>
                  </div>
                </div>
                <Switch
                  checked={event.recruitSpeakers}
                  onCheckedChange={(checked) =>
                    void toggleRecruitment("recruitSpeakers", checked)
                  }
                />
              </div>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <HandHeart className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">Recruit Volunteers</p>
                    <p className="text-xs text-muted-foreground">Allow members to apply as volunteers</p>
                  </div>
                </div>
                <Switch
                  checked={event.recruitVolunteers}
                  onCheckedChange={(checked) =>
                    void toggleRecruitment("recruitVolunteers", checked)
                  }
                />
              </div>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                <Mic className="mr-1 h-3 w-3" />
                Speakers: {event.recruitSpeakers ? "Was open" : "Closed"}
              </Badge>
              <Badge variant="outline">
                <HandHeart className="mr-1 h-3 w-3" />
                Volunteers: {event.recruitVolunteers ? "Was open" : "Closed"}
              </Badge>
            </div>
          )}
        </div>
      </EventDetailsView>

      {pendingUpdate ? (
        <EventDetailsSection title="Pending event changes">
          <p className="mb-3 text-sm text-muted-foreground">
            {pendingUpdate.hostName} submitted updates for this hosted event.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Title</p>
              <p className="mt-1 font-medium">{pendingUpdate.title}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Type</p>
              <p className="mt-1 font-medium capitalize">{pendingUpdate.type}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Date</p>
              <p className="mt-1 font-medium">{pendingUpdate.date}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Time</p>
              <p className="mt-1 font-medium">
                {pendingUpdate.time} – {pendingUpdate.endTime}
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Location</p>
              <p className="mt-1 font-medium">{pendingUpdate.location}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Capacity</p>
              <p className="mt-1 font-medium">{pendingUpdate.capacity}</p>
            </div>
            <div className="rounded-lg border p-3 sm:col-span-2">
              <p className="text-sm text-muted-foreground">Description</p>
              <p className="mt-1 text-sm leading-6">{pendingUpdate.description}</p>
            </div>
            <div className="rounded-lg border p-3 sm:col-span-2">
              <p className="text-sm text-muted-foreground">Recruitment</p>
              <p className="mt-1 text-sm">
                Speakers: {pendingUpdate.recruitSpeakers ? "Open" : "Closed"} · Volunteers:{" "}
                {pendingUpdate.recruitVolunteers ? "Open" : "Closed"}
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="border-red-500/50 text-red-600 hover:bg-red-500/10"
              onClick={() => {
                setUpdateRejectionReason("")
                setRejectUpdateOpen(true)
              }}
            >
              Reject changes
            </Button>
            <Button
              className="bg-green-600 hover:bg-green-700"
              onClick={() => {
                setNotifyMethod("none")
                setNotifyMessage(
                  `${pendingUpdate.title} has been updated. Please review the latest event details.`
                )
                setApproveUpdateOpen(true)
              }}
            >
              Approve changes
            </Button>
          </div>
        </EventDetailsSection>
      ) : null}

      {applications.length > 0 ? (
        <EventDetailsSection title="Speaker and volunteer applications">
          <div className="space-y-3">
            {applications.map((application) => (
              <div key={application.id} className="rounded-xl border p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="font-medium">
                      {application.applicantName} ·{" "}
                      {getEventApplicationTypeLabel(application.type)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {application.applicantEmail}
                      {application.applicantPhone ? ` · ${application.applicantPhone}` : ""}
                    </p>
                    {application.type === "speaker" ? (
                      <p className="mt-1 text-sm text-muted-foreground">
                        Topic: {application.speakerTopic || application.details || "—"}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">
                        Role: {application.volunteerRole || application.details || "—"}
                      </p>
                    )}
                    <p className="mt-1 text-sm capitalize">{application.status}</p>
                    {application.status === "rejected" && application.rejectionReason ? (
                      <p className="mt-2 text-sm text-red-600">
                        Remarks: {application.rejectionReason}
                      </p>
                    ) : null}
                  </div>
                  {isReviewableRoleApplication(application) ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-red-500/50 text-red-600 hover:bg-red-500/10"
                        disabled={reviewingApplicationId === application.id}
                        onClick={() => openRejectDialog(application)}
                      >
                        <XCircle className="mr-2 h-4 w-4" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700"
                        disabled={reviewingApplicationId === application.id}
                        onClick={() => void handleApproveApplication(application.id)}
                      >
                        <CheckCircle className="mr-2 h-4 w-4" />
                        {reviewingApplicationId === application.id
                          ? "Approving..."
                          : "Approve"}
                      </Button>
                    </div>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </EventDetailsSection>
      ) : null}

      <EventDetailsSection title="Participation records">
        <EventParticipationTable
          records={participation}
          searchQuery={searchQuery}
          roleFilter={roleFilter}
          onSearchQueryChange={setSearchQuery}
          onRoleFilterChange={setRoleFilter}
          showEventColumn={false}
        />
      </EventDetailsSection>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Event</DialogTitle>
            <DialogDescription>Update event details and recruitment settings</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="details-edit-title">Event Title *</Label>
              <Input
                id="details-edit-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="details-edit-description">Description *</Label>
              <Textarea
                id="details-edit-description"
                value={editForm.description}
                onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label>Event Type *</Label>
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
                <Label htmlFor="details-edit-capacity">Capacity *</Label>
                <Input
                  id="details-edit-capacity"
                  type="number"
                  value={editForm.capacity}
                  onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="details-edit-date">Start Date *</Label>
              <Input
                id="details-edit-date"
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="details-edit-time">Start Time *</Label>
                <Input
                  id="details-edit-time"
                  type="time"
                  value={editForm.time}
                  onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="details-edit-end-time">End Time *</Label>
                <Input
                  id="details-edit-end-time"
                  type="time"
                  value={editForm.endTime}
                  onChange={(e) => setEditForm({ ...editForm, endTime: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="details-edit-location">Location *</Label>
              <Input
                id="details-edit-location"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="details-edit-recruitSpeakers"
                  checked={editForm.recruitSpeakers}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, recruitSpeakers: checked === true })
                  }
                />
                <Label htmlFor="details-edit-recruitSpeakers" className="font-normal">
                  Recruit speakers
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="details-edit-recruitVolunteers"
                  checked={editForm.recruitVolunteers}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, recruitVolunteers: checked === true })
                  }
                />
                <Label htmlFor="details-edit-recruitVolunteers" className="font-normal">
                  Recruit volunteers
                </Label>
              </div>
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button onClick={() => void handleUpdateEvent()} disabled={isUpdating || !isEventFormComplete(editForm)}>
              {isUpdating ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Reject{" "}
              {rejectingApplication
                ? getEventApplicationTypeLabel(rejectingApplication.type)
                : "Application"}
            </DialogTitle>
            <DialogDescription>
              {`Provide a reason for rejecting this ${
                rejectingApplication
                  ? getEventApplicationTypeLabel(rejectingApplication.type).toLowerCase()
                  : "application"
              }. The applicant will receive an automated email with this reason.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="event-details-rejection-reason">
              Rejection Reason <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="event-details-rejection-reason"
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Explain why the application is being rejected..."
              rows={4}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => void handleRejectApplication()}
              disabled={isRejecting}
            >
              {isRejecting ? "Rejecting..." : "Reject Application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={approveUpdateOpen} onOpenChange={setApproveUpdateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve event changes</DialogTitle>
            <DialogDescription>
              The proposed details will replace the current event. Choose whether to notify participants.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Notify participants</Label>
              <Select value={notifyMethod} onValueChange={setNotifyMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Do not notify</SelectItem>
                  <SelectItem value="message">Send update message</SelectItem>
                  <SelectItem value="email">Send email</SelectItem>
                  <SelectItem value="both">Send message and email</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="approve-notify-message">Update message</Label>
              <Textarea
                id="approve-notify-message"
                rows={3}
                value={notifyMessage}
                onChange={(e) => setNotifyMessage(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button
              onClick={() => void handleApprovePendingUpdate()}
              disabled={isReviewingUpdate}
            >
              {isReviewingUpdate ? "Approving..." : "Approve changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectUpdateOpen} onOpenChange={setRejectUpdateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject event changes</DialogTitle>
            <DialogDescription>
              The current event details will stay unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reject-update-reason">Rejection reason</Label>
            <Textarea
              id="reject-update-reason"
              value={updateRejectionReason}
              onChange={(e) => setUpdateRejectionReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button
              variant="destructive"
              onClick={() => void handleRejectPendingUpdate()}
              disabled={isReviewingUpdate}
            >
              {isReviewingUpdate ? "Rejecting..." : "Reject changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel event"
        description={`Cancel "${event.title}"? This cannot be undone.`}
        confirmLabel="Cancel Event"
        confirming={isCancelling}
        confirmingLabel="Cancelling..."
        onConfirm={() => void confirmCancelEvent()}
      />
    </div>
  )
}
