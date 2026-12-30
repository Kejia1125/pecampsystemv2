"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CheckCircle2, HandHeart, Mic } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { EventDetailsSection, EventDetailsView } from "@/components/event-details-view"
import { MemberEventRecruitmentActions } from "@/components/member-event-recruitment-actions"
import { useMemberProfile } from "@/components/member-profile-provider"
import { isEventHistory } from "@/lib/event-history"
import type { Event } from "@/lib/types"
import { toast } from "sonner"

type MemberEventApplication = {
  id: string
  eventId?: string
  eventTitle?: string
  type: string
  status: string
  submittedAt?: string
  details?: string
  rejectionReason?: string
  speakerTopic?: string
  speakerBio?: string
  speakerExperience?: string
  volunteerRole?: string
  volunteerAvailability?: string
  volunteerSkills?: string
}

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

  const loadEvent = useCallback(async () => {
    try {
      const res = await fetch(`/api/member/events/${eventId}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load event")
      setEvent(data.event)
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
    const previousEvent = event
    const previousRegistered = registered
    setRegistered(true)
    setEvent({ ...event, registered: event.registered + 1 })
    toast.success("Successfully registered for the event!")
    try {
      const res = await fetch(`/api/member/events/${event.id}/register`, { method: "POST" })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Registration failed")
      await loadEvent()
    } catch (err) {
      setEvent(previousEvent)
      setRegistered(previousRegistered)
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
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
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

  return (
    <div className="space-y-6">
      <EventDetailsView
        event={event}
        backHref="/member/events"
        extraBadges={
          registered ? (
            <Badge className="border-white/20 bg-white/15 text-white hover:bg-white/15">
              <CheckCircle2 className="mr-1 h-3 w-3" />
              Registered
            </Badge>
          ) : null
        }
        actions={
          canAct ? (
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
          ) : null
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
    </div>
  )
}
