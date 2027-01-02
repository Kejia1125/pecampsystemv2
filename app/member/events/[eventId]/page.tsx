"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CheckCircle2, HandHeart, Mic } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { LoadingState } from "@/components/loading-state"
import { EventDetailsSection, EventDetailsView } from "@/components/event-details-view"
import {
  MemberEventRecruitmentActions,
  type MemberEventApplication,
} from "@/components/member-event-recruitment-actions"
import { useMemberProfile } from "@/components/member-profile-provider"
import { isEventHistory } from "@/lib/event-history"
import { getTodayDateString, isPastDate } from "@/lib/date-format"
import { isEventHostedByMember } from "@/lib/event-utils"
import { ConfirmDialog } from "@/components/confirm-dialog"
import type { Event } from "@/lib/types"
import { toast } from "sonner"

export default function MemberEventDetailsPage() {
  const params = useParams<{ eventId: string }>()
  const eventId = params.eventId
  const { profile } = useMemberProfile()
  const hasFullAccess = profile?.hasFullAccess !== false
  const [event, setEvent] = useState<Event | null>(null)
  const [registered, setRegistered] = useState(false)
  const [applications, setApplications] = useState<MemberEventApplication[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    date: "",
    endDate: "",
    time: "",
    endTime: "",
    location: "",
    notifyMethod: "none",
    notifyMessage: "",
  })

  const loadEvent = useCallback(async () => {
    try {
      const res = await fetch(`/api/member/events/${eventId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load event")
      setEvent(data.event)
      setEditForm({
        title: data.event.title ?? "",
        description: data.event.description ?? "",
        date: data.event.date ?? "",
        endDate: data.event.endDate ?? "",
        time: data.event.time ?? "",
        endTime: data.event.endTime ?? "",
        location: data.event.location ?? "",
        notifyMethod: "none",
        notifyMessage: "",
      })
      setRegistered(Boolean(data.registered))
      setApplications(Array.isArray(data.applications) ? data.applications : [])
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
    if (!event) return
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
        body: JSON.stringify(editForm),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update event")
      setEvent(data.event)
      toast.success("Event details updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update event")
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
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setCancelOpen(true)}
                disabled={isCancelling}
              >
                {isCancelling ? "Cancelling..." : "Cancel Event"}
              </Button>
            ) : null}
          </>
        }
      >
        {recruitmentOpen ? (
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

      {canHostManage ? (
        <EventDetailsSection title="Update hosted event">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="host-title">Title</Label>
              <Input
                id="host-title"
                value={editForm.title}
                onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="host-description">Description</Label>
              <Textarea
                id="host-description"
                rows={4}
                value={editForm.description}
                onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host-date">Date</Label>
              <Input
                id="host-date"
                type="date"
                min={getTodayDateString()}
                value={editForm.date}
                onChange={(e) => setEditForm((prev) => ({ ...prev, date: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host-end-date">End date</Label>
              <Input
                id="host-end-date"
                type="date"
                min={getTodayDateString()}
                value={editForm.endDate}
                onChange={(e) => setEditForm((prev) => ({ ...prev, endDate: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host-time">Start time</Label>
              <Input
                id="host-time"
                value={editForm.time}
                onChange={(e) => setEditForm((prev) => ({ ...prev, time: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="host-end-time">End time</Label>
              <Input
                id="host-end-time"
                value={editForm.endTime}
                onChange={(e) => setEditForm((prev) => ({ ...prev, endTime: e.target.value }))}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="host-location">Location</Label>
              <Input
                id="host-location"
                value={editForm.location}
                onChange={(e) => setEditForm((prev) => ({ ...prev, location: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Notify participants</Label>
              <Select
                value={editForm.notifyMethod}
                onValueChange={(notifyMethod) => setEditForm((prev) => ({ ...prev, notifyMethod }))}
              >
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
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="host-notify-message">Update message</Label>
              <Textarea
                id="host-notify-message"
                rows={3}
                placeholder="Optional note for participants"
                value={editForm.notifyMessage}
                onChange={(e) => setEditForm((prev) => ({ ...prev, notifyMessage: e.target.value }))}
              />
            </div>
          </div>
          <Button className="mt-4" onClick={() => void handleSaveHostedEvent()} disabled={isSaving}>
            {isSaving ? "Saving..." : "Save event changes"}
          </Button>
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
