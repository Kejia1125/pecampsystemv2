"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CheckCircle2, Edit, HandHeart, Mic } from "lucide-react"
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
import { Textarea } from "@/components/ui/textarea"
import { LoadingState } from "@/components/loading-state"
import { EventDetailsSection, EventDetailsView } from "@/components/event-details-view"
import {
  MemberEventRecruitmentActions,
  type MemberEventApplication,
} from "@/components/member-event-recruitment-actions"
import { useMemberProfile } from "@/components/member-profile-provider"
import { isEventHistory } from "@/lib/event-history"
import { getTodayDateString, isPastDate } from "@/lib/date-format"
import { isEventHostedByMember, toTimeInputValue } from "@/lib/event-utils"
import { ConfirmDialog } from "@/components/confirm-dialog"
import type { Event, EventType } from "@/lib/types"
import { toast } from "sonner"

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

type PendingEventUpdate = {
  id: string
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

export default function MemberEventDetailsPage() {
  const params = useParams<{ eventId: string }>()
  const eventId = params.eventId
  const { profile } = useMemberProfile()
  const hasFullAccess = profile?.hasFullAccess !== false
  const [event, setEvent] = useState<Event | null>(null)
  const [registered, setRegistered] = useState(false)
  const [applications, setApplications] = useState<MemberEventApplication[]>([])
  const [pendingUpdate, setPendingUpdate] = useState<PendingEventUpdate | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [editDialogOpen, setEditDialogOpen] = useState(false)
  const [editForm, setEditForm] = useState<EventFormState>(emptyEventForm())

  const loadEvent = useCallback(async () => {
    try {
      const res = await fetch(`/api/member/events/${eventId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load event")
      setEvent(data.event)
      setRegistered(Boolean(data.registered))
      setApplications(Array.isArray(data.applications) ? data.applications : [])
      setPendingUpdate(data.pendingUpdate ?? null)
      setError(null)
    } catch (err) {
      setEvent(null)
      setError(err instanceof Error ? err.message : "Failed to load event")
    } finally {
      setIsLoading(false)
    }
  }, [eventId])

  useEffect(() => {
    void loadEvent()
  }, [loadEvent])

  const handleRegister = async () => {
    if (!event) return
    try {
      const res = await fetch(`/api/member/events/${event.id}/register`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Registration failed")
      setRegistered(true)
      setEvent({ ...event, registered: event.registered + 1 })
      toast.success("Successfully registered for the event!")
      await loadEvent()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Registration failed")
    }
  }

  const handleUnregister = async () => {
    if (!event) return
    const previousEvent = event
    const previousRegistered = registered
    setRegistered(false)
    setEvent({ ...event, registered: Math.max(0, event.registered - 1) })
    toast.success("Registration cancelled")
    try {
      const res = await fetch(`/api/member/events/${event.id}/register`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to cancel registration")
      await loadEvent()
    } catch (err) {
      setEvent(previousEvent)
      setRegistered(previousRegistered)
      toast.error(err instanceof Error ? err.message : "Failed to cancel registration")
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
          <Link href="/member/events">Back to events</Link>
        </Button>
      </div>
    )
  }

  const canAct = hasFullAccess && !isEventHistory(event)
  const isFull = event.registered >= event.capacity
  const recruitmentOpen = event.recruitSpeakers || event.recruitVolunteers
  const isHost = isEventHostedByMember(event, profile)
  const canHostManage = isHost && hasFullAccess && !isEventHistory(event)

  const openEditDialog = () => {
    setEditForm({
      title: pendingUpdate?.title ?? event.title,
      description: pendingUpdate?.description ?? event.description,
      type: (pendingUpdate?.type as EventType | undefined) ?? event.type,
      capacity: String(pendingUpdate?.capacity ?? event.capacity),
      date: pendingUpdate?.date ?? event.date,
      endDate: event.endDate || event.date,
      time: toTimeInputValue(pendingUpdate?.time ?? event.time),
      endTime: toTimeInputValue(pendingUpdate?.endTime ?? event.endTime),
      location: pendingUpdate?.location ?? event.location,
      recruitSpeakers: pendingUpdate?.recruitSpeakers ?? event.recruitSpeakers,
      recruitVolunteers: pendingUpdate?.recruitVolunteers ?? event.recruitVolunteers,
    })
    setEditDialogOpen(true)
  }

  const handleCancelHostedEvent = async () => {
    if (!event) return
    const previous = event
    setEvent({ ...event, status: "cancelled", registered: 0 })
    setCancelOpen(false)
    setIsCancelling(true)
    toast.success("Event cancelled successfully")
    try {
      const res = await fetch(`/api/member/events/${event.id}`, {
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

  const handleSaveHostedEvent = async () => {
    if (!event || !isEventFormComplete(editForm)) {
      toast.error("Please fill in all required fields")
      return
    }
    if (
      (editForm.date !== event.date && isPastDate(editForm.date)) ||
      (editForm.endDate !== event.endDate && isPastDate(editForm.endDate))
    ) {
      toast.error("Event hosting cannot use a date that has already passed")
      return
    }
    setIsSaving(true)
    try {
      const res = await fetch(`/api/member/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to submit event changes")
      setEditDialogOpen(false)
      await loadEvent()
      toast.success("Event changes submitted for admin approval")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit event changes")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <EventDetailsView
        event={event}
        backHref="/member/events"
        extraBadges={
          <>
            {isHost ? (
              <Badge className="border-white/20 bg-white/15 text-white hover:bg-white/15">
                Hosted by you
              </Badge>
            ) : null}
            {pendingUpdate ? (
              <Badge className="border-white/20 bg-white/15 text-white hover:bg-white/15">
                Changes pending approval
              </Badge>
            ) : null}
            {registered ? (
              <Badge className="border-white/20 bg-white/15 text-white hover:bg-white/15">
                <CheckCircle2 className="mr-1 h-3 w-3" />
                Registered
              </Badge>
            ) : null}
          </>
        }
        actions={
          <>
            {canAct ? (
              registered ? (
                <Button
                  variant="outline"
                  className="w-full text-destructive hover:text-destructive"
                  onClick={() => void handleUnregister()}
                >
                  Cancel Registration
                </Button>
              ) : (
                <Button className="w-full" disabled={isFull} onClick={() => void handleRegister()}>
                  {isFull ? "Event Full" : "Register Now"}
                </Button>
              )
            ) : registered ? (
            <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              You are registered for this event.
            </p>
          ) : !hasFullAccess ? (
            <p className="rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
              Renew your membership to register or apply.
            </p>
          ) : null}
            {canHostManage ? (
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
                  {isCancelling ? "Cancelling..." : "Cancel Event"}
                </Button>
              </>
            ) : null}
          </>
        }
      >
        {isHost ? (
          <div className="space-y-4 rounded-xl border border-border p-4">
            <p className="text-sm font-medium">Recruitment</p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">
                <Mic className="mr-1 h-3 w-3" />
                Speakers: {event.recruitSpeakers ? "Open" : "Closed"}
              </Badge>
              <Badge variant="outline">
                <HandHeart className="mr-1 h-3 w-3" />
                Volunteers: {event.recruitVolunteers ? "Open" : "Closed"}
              </Badge>
            </div>
          </div>
        ) : recruitmentOpen ? (
          <div className="space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Mic className="h-5 w-5 text-primary" />
              Speaker and volunteer roles
            </h2>
            {canAct ? (
              <MemberEventRecruitmentActions
                event={event}
                applications={applications}
                size="default"
                onApplied={(application) =>
                  setApplications((current) => [
                    application,
                    ...current.filter((item) => item.id !== application.id),
                  ])
                }
                onApplyFailed={(applicationId) =>
                  setApplications((current) =>
                    current.filter((item) => item.id !== applicationId)
                  )
                }
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {event.recruitSpeakers ? (
                  <Badge variant="outline">
                    <Mic className="mr-1 h-3 w-3" />
                    Speakers open
                  </Badge>
                ) : null}
                {event.recruitVolunteers ? (
                  <Badge variant="outline">
                    <HandHeart className="mr-1 h-3 w-3" />
                    Volunteers open
                  </Badge>
                ) : null}
              </div>
            )}
          </div>
        ) : null}
      </EventDetailsView>

      {canHostManage && pendingUpdate ? (
        <EventDetailsSection title="Pending event changes">
          <p className="mb-3 text-sm text-muted-foreground">
            These changes will go live after admin approval.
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
          </div>
        </EventDetailsSection>
      ) : null}

      {isHost && recruitmentOpen && canAct ? (
        <EventDetailsSection title="Speaker and volunteer roles">
          <MemberEventRecruitmentActions
            event={event}
            applications={applications}
            size="default"
            onApplied={(application) =>
              setApplications((current) => [
                application,
                ...current.filter((item) => item.id !== application.id),
              ])
            }
            onApplyFailed={(applicationId) =>
              setApplications((current) =>
                current.filter((item) => item.id !== applicationId)
              )
            }
          />
        </EventDetailsSection>
      ) : null}

      {applications.length > 0 ? (
        <EventDetailsSection title="Your applications">
          <div className="space-y-3">
            {applications.map((application) => (
              <div
                key={application.id}
                className="flex flex-col gap-2 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium capitalize">{application.type.replaceAll("_", " ")}</p>
                  {application.details ? (
                    <p className="text-sm text-muted-foreground">{application.details}</p>
                  ) : null}
                  {application.status === "rejected" && application.rejectionReason ? (
                    <p className="text-sm text-red-600">Remarks: {application.rejectionReason}</p>
                  ) : null}
                </div>
                <Badge variant="outline" className="w-fit capitalize">
                  {application.status}
                </Badge>
              </div>
            ))}
          </div>
        </EventDetailsSection>
      ) : null}

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Event</DialogTitle>
            <DialogDescription>
              Update event details and recruitment settings. Changes need admin approval.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="host-edit-title">Event Title *</Label>
              <Input
                id="host-edit-title"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="host-edit-description">Description *</Label>
              <Textarea
                id="host-edit-description"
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
                <Label htmlFor="host-edit-capacity">Capacity *</Label>
                <Input
                  id="host-edit-capacity"
                  type="number"
                  value={editForm.capacity}
                  onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="host-edit-date">Start Date *</Label>
              <Input
                id="host-edit-date"
                type="date"
                min={getTodayDateString()}
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor="host-edit-time">Start Time *</Label>
                <Input
                  id="host-edit-time"
                  type="time"
                  value={editForm.time}
                  onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="host-edit-end-time">End Time *</Label>
                <Input
                  id="host-edit-end-time"
                  type="time"
                  value={editForm.endTime}
                  onChange={(e) => setEditForm({ ...editForm, endTime: e.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="host-edit-location">Location *</Label>
              <Input
                id="host-edit-location"
                value={editForm.location}
                onChange={(e) => setEditForm({ ...editForm, location: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="host-edit-recruitSpeakers"
                  checked={editForm.recruitSpeakers}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, recruitSpeakers: checked === true })
                  }
                />
                <Label htmlFor="host-edit-recruitSpeakers" className="font-normal">
                  Recruit speakers
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="host-edit-recruitVolunteers"
                  checked={editForm.recruitVolunteers}
                  onCheckedChange={(checked) =>
                    setEditForm({ ...editForm, recruitVolunteers: checked === true })
                  }
                />
                <Label htmlFor="host-edit-recruitVolunteers" className="font-normal">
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
            <Button
              onClick={() => void handleSaveHostedEvent()}
              disabled={isSaving || !isEventFormComplete(editForm)}
            >
              {isSaving ? "Submitting..." : "Submit for approval"}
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
        onConfirm={() => void handleCancelHostedEvent()}
      />
    </div>
  )
}
