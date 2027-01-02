"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
import { Mic, HandHeart, Send, CheckCircle2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { toast } from "sonner"
import { formatEventTimeRange } from "@/lib/event-utils"
import { useMemberProfile } from "@/components/member-profile-provider"
import type { Event } from "@/lib/types"

export type MemberEventApplication = {
  id: string
  eventId?: string
  eventTitle?: string
  type: "registration" | "speaker" | "volunteer" | "new_event"
  status: "pending" | "approved" | "rejected"
  submittedAt: string
  details?: string
  rejectionReason?: string
  eventDate?: string
  eventTime?: string
  eventLocation?: string
  speakerTopic?: string
  speakerBio?: string
  speakerExperience?: string
  volunteerRole?: string
  volunteerAvailability?: string
  volunteerSkills?: string
}

type MemberEventRecruitmentActionsProps = {
  event: Event
  applications: MemberEventApplication[]
  onApplied?: (application: MemberEventApplication) => void
  onApplyFailed?: (applicationId: string) => void
  size?: "sm" | "default"
  mode?: "both" | "speaker" | "volunteer"
}

export function MemberEventRecruitmentActions({
  event,
  applications,
  onApplied,
  onApplyFailed,
  size = "sm",
  mode = "both",
}: MemberEventRecruitmentActionsProps) {
  const { profile } = useMemberProfile()
  const [showSpeakerDialog, setShowSpeakerDialog] = React.useState(false)
  const [showVolunteerDialog, setShowVolunteerDialog] = React.useState(false)
  const [speakerForm, setSpeakerForm] = React.useState({ topic: "", bio: "", experience: "", phone: "" })
  const [volunteerForm, setVolunteerForm] = React.useState({
    role: "",
    availability: "",
    skills: "",
    phone: "",
  })
  const [localSpeakerApplied, setLocalSpeakerApplied] = React.useState(false)
  const [localVolunteerApplied, setLocalVolunteerApplied] = React.useState(false)

  const hasSpeakerApp =
    localSpeakerApplied ||
    applications.some(
      (a) => a.eventId === event.id && a.type === "speaker" && a.status !== "rejected"
    )
  const hasVolunteerApp =
    localVolunteerApplied ||
    applications.some(
      (a) => a.eventId === event.id && a.type === "volunteer" && a.status !== "rejected"
    )

  const submitApplication = async (
    payload: Record<string, unknown>,
    optimistic: MemberEventApplication,
    revert: () => void
  ) => {
    try {
      const res = await fetch("/api/member/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to submit application")
      onApplied?.(data)
    } catch (err) {
      revert()
      onApplyFailed?.(optimistic.id)
      toast.error(err instanceof Error ? err.message : "Failed to submit application")
    }
  }

  const handleSpeakerSubmit = () => {
    if (!speakerForm.topic.trim() || !speakerForm.phone.trim()) {
      toast.error("Please enter a proposed topic and contact number")
      return
    }
    const optimistic: MemberEventApplication = {
      id: `local-speaker-${event.id}`,
      eventId: event.id,
      eventTitle: event.title,
      type: "speaker",
      status: "pending",
      submittedAt: new Date().toISOString(),
      details: speakerForm.topic,
      eventDate: event.date,
      eventTime: formatEventTimeRange(event.time, event.endTime),
      eventLocation: event.location,
      speakerTopic: speakerForm.topic,
      speakerBio: speakerForm.bio,
      speakerExperience: speakerForm.experience,
    }
    const payload = {
      type: "speaker" as const,
      eventId: event.id,
      topic: speakerForm.topic,
      bio: speakerForm.bio,
      experience: speakerForm.experience,
      phone: speakerForm.phone.trim(),
    }
    setSpeakerForm({ topic: "", bio: "", experience: "", phone: "" })
    setShowSpeakerDialog(false)
    setLocalSpeakerApplied(true)
    onApplied?.(optimistic)
    toast.success("Your application is successful and pending approval.")
    void submitApplication(payload, optimistic, () => setLocalSpeakerApplied(false))
  }

  const handleVolunteerSubmit = () => {
    if (!volunteerForm.role || !volunteerForm.phone.trim()) {
      toast.error("Please select a volunteer role and enter a contact number")
      return
    }
    const optimistic: MemberEventApplication = {
      id: `local-volunteer-${event.id}`,
      eventId: event.id,
      eventTitle: event.title,
      type: "volunteer",
      status: "pending",
      submittedAt: new Date().toISOString(),
      details: volunteerForm.role,
      eventDate: event.date,
      eventTime: formatEventTimeRange(event.time, event.endTime),
      eventLocation: event.location,
      volunteerRole: volunteerForm.role,
      volunteerAvailability: volunteerForm.availability,
      volunteerSkills: volunteerForm.skills,
    }
    const payload = {
      type: "volunteer" as const,
      eventId: event.id,
      role: volunteerForm.role,
      availability: volunteerForm.availability,
      skills: volunteerForm.skills,
      phone: volunteerForm.phone.trim(),
    }
    setVolunteerForm({ role: "", availability: "", skills: "", phone: "" })
    setShowVolunteerDialog(false)
    setLocalVolunteerApplied(true)
    onApplied?.(optimistic)
    toast.success("Your application is successful and pending approval.")
    void submitApplication(payload, optimistic, () => setLocalVolunteerApplied(false))
  }

  const speakerOpen = Boolean(event.recruitSpeakers)
  const volunteerOpen = Boolean(event.recruitVolunteers)

  const roleCard = (
    role: "speaker" | "volunteer",
    open: boolean,
    applied: boolean,
    onApply: () => void
  ) => {
    const Icon = role === "speaker" ? Mic : HandHeart
    const label = role === "speaker" ? "Speaker" : "Volunteer"
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-lg border px-3 py-2",
          open ? "bg-background" : "bg-muted/40"
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
              role === "speaker"
                ? "bg-violet-500/10 text-violet-600"
                : "bg-emerald-500/10 text-emerald-600"
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-medium">{label}</p>
            <p className="text-xs text-muted-foreground">
              {applied ? "Application submitted" : open ? "Applications open" : "Applications closed"}
            </p>
          </div>
        </div>
        {open ? (
          <Button
            variant={applied ? "secondary" : "default"}
            size="sm"
            disabled={applied}
            onClick={onApply}
            className="shrink-0"
          >
            {applied ? (
              <>
                <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                Applied
              </>
            ) : (
              "Apply"
            )}
          </Button>
        ) : (
          <span className="shrink-0 rounded-md border px-2 py-1 text-xs text-muted-foreground">Closed</span>
        )}
      </div>
    )
  }

  return (
    <>
      {mode === "both" ? (
        speakerOpen || volunteerOpen ? (
          <div className="grid gap-2">
            {speakerOpen
              ? roleCard("speaker", true, hasSpeakerApp, () => {
                  setSpeakerForm((current) => ({
                    ...current,
                    phone: current.phone || profile?.phone || "",
                  }))
                  setShowSpeakerDialog(true)
                })
              : null}
            {volunteerOpen
              ? roleCard("volunteer", true, hasVolunteerApp, () => {
                  setVolunteerForm((current) => ({
                    ...current,
                    phone: current.phone || profile?.phone || "",
                  }))
                  setShowVolunteerDialog(true)
                })
              : null}
          </div>
        ) : null
      ) : (mode === "speaker" ? speakerOpen : volunteerOpen) ? (
        <Button
          variant={(mode === "speaker" ? hasSpeakerApp : hasVolunteerApp) ? "secondary" : "outline"}
          size={size}
          disabled={mode === "speaker" ? hasSpeakerApp : hasVolunteerApp}
          onClick={() => {
            if (mode === "speaker") {
              setSpeakerForm((current) => ({
                ...current,
                phone: current.phone || profile?.phone || "",
              }))
              setShowSpeakerDialog(true)
              return
            }
            setVolunteerForm((current) => ({
              ...current,
              phone: current.phone || profile?.phone || "",
            }))
            setShowVolunteerDialog(true)
          }}
        >
          {mode === "speaker" ? (
            <Mic className="mr-1 h-3.5 w-3.5" />
          ) : (
            <HandHeart className="mr-1 h-3.5 w-3.5" />
          )}
          {(mode === "speaker" ? hasSpeakerApp : hasVolunteerApp) ? "Applied" : "Apply"}
        </Button>
      ) : null}

      <Dialog open={showSpeakerDialog} onOpenChange={setShowSpeakerDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-primary" />
              Apply as Speaker
            </DialogTitle>
            <DialogDescription>
              Speaker applications need admin approval before they are confirmed.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-3 text-sm">
            <p className="font-medium">{event.title}</p>
            <p className="mt-1 text-muted-foreground">
              {event.date} · {formatEventTimeRange(event.time, event.endTime)} · {event.location}
            </p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`speaker-topic-${event.id}`}>Proposed Topic *</Label>
              <Input
                id={`speaker-topic-${event.id}`}
                placeholder="What would you like to speak about?"
                value={speakerForm.topic}
                onChange={(e) => setSpeakerForm({ ...speakerForm, topic: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`speaker-phone-${event.id}`}>Contact Number *</Label>
              <Input
                id={`speaker-phone-${event.id}`}
                placeholder="Phone number for contact"
                value={speakerForm.phone}
                onChange={(e) => setSpeakerForm({ ...speakerForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`speaker-bio-${event.id}`}>Brief Bio</Label>
              <Textarea
                id={`speaker-bio-${event.id}`}
                placeholder="Tell us about yourself and your expertise"
                rows={3}
                value={speakerForm.bio}
                onChange={(e) => setSpeakerForm({ ...speakerForm, bio: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`speaker-exp-${event.id}`}>Speaking Experience</Label>
              <Textarea
                id={`speaker-exp-${event.id}`}
                placeholder="Previous speaking engagements or relevant experience"
                rows={3}
                value={speakerForm.experience}
                onChange={(e) =>
                  setSpeakerForm({ ...speakerForm, experience: e.target.value })
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" type="button" onClick={() => setShowSpeakerDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSpeakerSubmit}
              disabled={!speakerForm.topic.trim() || !speakerForm.phone.trim()}
            >
              <Send className="mr-2 h-4 w-4" />
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showVolunteerDialog} onOpenChange={setShowVolunteerDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HandHeart className="h-5 w-5 text-primary" />
              Apply as Volunteer
            </DialogTitle>
            <DialogDescription>
              Volunteer applications need admin approval before they are confirmed.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-3 text-sm">
            <p className="font-medium">{event.title}</p>
            <p className="mt-1 text-muted-foreground">
              {event.date} · {formatEventTimeRange(event.time, event.endTime)} · {event.location}
            </p>
          </div>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor={`volunteer-role-${event.id}`}>Preferred Role *</Label>
              <Select
                value={volunteerForm.role}
                onValueChange={(v) => setVolunteerForm({ ...volunteerForm, role: v })}
              >
                <SelectTrigger id={`volunteer-role-${event.id}`}>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="registration">Registration Desk</SelectItem>
                  <SelectItem value="usher">Usher/Guide</SelectItem>
                  <SelectItem value="technical">Technical Support</SelectItem>
                  <SelectItem value="logistics">Logistics</SelectItem>
                  <SelectItem value="hospitality">Hospitality</SelectItem>
                  <SelectItem value="photography">Photography/Media</SelectItem>
                  <SelectItem value="general">General Helper</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor={`volunteer-phone-${event.id}`}>Contact Number *</Label>
              <Input
                id={`volunteer-phone-${event.id}`}
                placeholder="Phone number for contact"
                value={volunteerForm.phone}
                onChange={(e) =>
                  setVolunteerForm({ ...volunteerForm, phone: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`volunteer-availability-${event.id}`}>Availability</Label>
              <Input
                id={`volunteer-availability-${event.id}`}
                placeholder="e.g., Full day, Morning only"
                value={volunteerForm.availability}
                onChange={(e) =>
                  setVolunteerForm({ ...volunteerForm, availability: e.target.value })
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`volunteer-skills-${event.id}`}>Relevant Skills</Label>
              <Textarea
                id={`volunteer-skills-${event.id}`}
                placeholder="Any skills or experience relevant to volunteering"
                rows={3}
                value={volunteerForm.skills}
                onChange={(e) => setVolunteerForm({ ...volunteerForm, skills: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowVolunteerDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleVolunteerSubmit}
              disabled={!volunteerForm.role || !volunteerForm.phone.trim()}
            >
              <Send className="mr-2 h-4 w-4" />
              Submit Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}