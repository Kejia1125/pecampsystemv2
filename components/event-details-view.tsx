"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowLeft, Calendar, Clock, MapPin, Mic, Users } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { StatusBadge } from "@/components/status-badge"
import {
  eventTypeColors,
  formatEventDate,
  formatEventHostingLabel,
  formatEventTimeRange,
} from "@/lib/event-utils"
import type { Event } from "@/lib/types"
import { getEventDisplayStatus } from "@/lib/event-schedule"

function FactTile({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Calendar
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-background p-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 font-medium leading-snug">{value}</p>
      </div>
    </div>
  )
}

export function EventDetailsView({
  event,
  backHref,
  extraBadges,
  actions,
  children,
}: {
  event: Event
  backHref: string
  extraBadges?: ReactNode
  actions?: ReactNode
  children?: ReactNode
}) {
  const registrationPercentage = event.capacity
    ? Math.min(100, Math.round((event.registered / event.capacity) * 100))
    : 0
  const spotsLeft = Math.max(0, event.capacity - event.registered)

  return (
    <div className="space-y-6">
      <Button variant="ghost" className="-ml-2 w-fit" asChild>
        <Link href={backHref}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to events
        </Link>
      </Button>

      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="bg-gradient-to-br from-[#1d4f91] via-[#2563a8] to-[#26aae1] px-6 py-8 text-white sm:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border-white/20 bg-white/15 capitalize text-white hover:bg-white/15">
              {event.type}
            </Badge>
            <StatusBadge status={getEventDisplayStatus(event)} className="border-white/20 bg-white/15 text-white" />
            {extraBadges}
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">{event.title}</h1>
          <p className="mt-3 max-w-3xl text-sm text-white/85 sm:text-base">
            {formatEventHostingLabel(event)}
          </p>
        </div>

        <div className="grid gap-6 p-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:p-8">
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold">About this event</h2>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-muted-foreground sm:text-base">
                {event.description}
              </p>
            </div>

            {event.speakers && event.speakers.length > 0 ? (
              <div>
                <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
                  <Mic className="h-5 w-5 text-primary" />
                  Speakers
                </h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {event.speakers.map((speaker) => (
                    <div
                      key={speaker.id}
                      className="flex items-start gap-3 rounded-xl border border-border p-4"
                    >
                      <Avatar className="h-11 w-11">
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {speaker.name
                            .split(" ")
                            .map((part) => part[0])
                            .join("")
                            .slice(0, 2)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="font-medium">{speaker.name}</p>
                        <p className="text-sm text-muted-foreground">{speaker.title}</p>
                        {speaker.bio ? (
                          <p className="mt-2 text-sm leading-6 text-muted-foreground">{speaker.bio}</p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {children}
          </div>

          <aside className="space-y-4">
            <FactTile icon={Calendar} label="Date" value={formatEventDate(event.date)} />
            <FactTile
              icon={Clock}
              label="Time"
              value={formatEventTimeRange(event.time, event.endTime) || "—"}
            />
            <FactTile icon={MapPin} label="Location" value={event.location} />
            <div className="rounded-xl border border-border bg-background p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Users className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Registration
                  </p>
                  <p className="mt-1 font-medium">
                    {event.registered} / {event.capacity} registered
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {spotsLeft === 0 ? "This event is full" : `${spotsLeft} spots left`}
                  </p>
                </div>
              </div>
              <Progress value={registrationPercentage} className="mt-4 h-2" />
              <p className="mt-2 text-xs text-muted-foreground">
                {registrationPercentage}% capacity filled
              </p>
            </div>
            {actions ? <div className="space-y-2">{actions}</div> : null}
          </aside>
        </div>
      </section>
    </div>
  )
}

export function EventDetailsSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="mb-4 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  )
}
