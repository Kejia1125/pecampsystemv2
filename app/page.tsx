"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { StatusBadge } from "@/components/status-badge"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { isEventHistory } from "@/lib/event-history"
import { eventTypeColors, formatEventHostingLabel, formatEventTimeRange } from "@/lib/event-utils"
import type { Event } from "@/lib/types"
import {
  Calendar,
  Award,
  Megaphone,
  Users,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Mic,
  HandHeart,
} from "lucide-react"

const slides = [
  {
    kicker: "Persatuan Capaian Maklumat dan Pengurusan Pengetahuan",
    title: "Welcome to PECAMP",
    body: "The Society of Information Retrieval and Knowledge Management Malaysia. A home for academicians and professionals in information retrieval, knowledge management, and data science.",
  },
  {
    kicker: "Membership",
    title: "Join the society",
    body: "Membership is open to academicians and professionals working in information retrieval and knowledge management. Register, renew, and keep your certificate in one place.",
  },
  {
    kicker: "Activities",
    title: "Events, seminars, and announcements",
    body: "View upcoming society events, seminars, and workshops. Sign in to register and take part.",
  },
]

const activities = [
  {
    title: "Events",
    description: "Conferences, seminars, and workshops organised with PECAMP. Members can register and track attendance.",
    href: "/#activities",
    icon: Calendar,
    accent: "border-t-[#26aae1]",
  },
  {
    title: "Announcements",
    description: "Calls, meetings, and society updates published for members.",
    href: "/login",
    icon: Megaphone,
    accent: "border-t-[#76c046]",
  },
  {
    title: "Membership",
    description: "Apply for membership, renew each year, and download your membership certificate.",
    href: "/register",
    icon: Award,
    accent: "border-t-[#f0ad4e]",
  },
  {
    title: "Community",
    description: "Forums and messages for members to share work and stay in touch.",
    href: "/login",
    icon: Users,
    accent: "border-t-[#5bc0de]",
  },
]

const committeeMembers = [
  {
    name: "Prof. Ts. Dr. Nurfadhlina Mohd Sharef",
    role: "President",
    institution: "Universiti Putra Malaysia (UPM)",
    email: "nurfadhlina@upm.edu.my",
    photo: "/committee/nurfadhlina.jpg",
  },
  {
    name: "Associate Prof. Ts. Dr. Mas Rina Mustaffa",
    role: "Vice President",
    institution: "Universiti Putra Malaysia (UPM)",
    email: "MasRina@upm.edu.my",
    photo: "/committee/mas-rina.jpg",
  },
  {
    name: "Ts. Dr. Nurul Amelina Nasharuddin",
    role: "Secretary",
    institution: "Universiti Putra Malaysia (UPM)",
    email: "nurulamelina@upm.edu.my",
    photo: "/committee/nurul-amelina.jpeg",
  },
  {
    name: "Prof. Ts. Dr. Sri Devi Ravana",
    role: "Assistant Secretary",
    institution: "Universiti Malaya (UM)",
    email: "sdevi@um.edu.my",
    photo: "/committee/sri-devi.jpg",
  },
  {
    name: "Associate Prof. Ts. Dr. Masnizah Mohd",
    role: "Treasurer",
    institution: "Universiti Kebangsaan Malaysia (UKM)",
    email: "masnizah.mohd@ukm.edu.my",
    photo: "/committee/masnizah.jpg",
  },
  {
    name: "Prof. Dr. Nor Liyana Mohd Shuib",
    role: "Assistant Treasurer",
    institution: "Universiti Malaya (UM)",
    email: "liyanashuib@um.edu.my",
    photo: "/committee/liyana.jpg",
  },
  {
    name: "Prof. Datin Dr. Roslina Othman",
    role: "Committee Member",
    institution: "International Islamic University Malaysia (IIUM)",
    email: "roslina@iium.edu.my",
    photo: "/committee/roslina.jpg",
  },
  {
    name: "Prof. Ts. Dr. Dayang Nurfatimah Awang Iskandar",
    role: "Committee Member",
    institution: "Universiti Malaysia Sarawak (UNIMAS)",
    email: "dnfaiz@unimas.my",
    photo: "/committee/dayang-nurfatimah.jpg",
  },
  {
    name: "Prof. Dr. Shahrul Azman Mohd Noah",
    role: "Committee Member",
    institution: "Universiti Kebangsaan Malaysia (UKM)",
    email: "shahrul@ukm.edu.my",
    photo: "/committee/shahrul.jpg",
  },
  {
    name: "Ts. Dr. Haslizatul Fairuz Mohamed Hanum",
    role: "Committee Member",
    institution: "Universiti Teknologi MARA (UiTM)",
    email: "haslizatul@uitm.edu.my",
    photo: "/committee/haslizatul.png",
  },
]

export default function HomePage() {
  const [index, setIndex] = useState(0)
  const [events, setEvents] = useState<Event[]>([])
  const [eventsLoading, setEventsLoading] = useState(true)
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null)

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((current) => (current + 1) % slides.length)
    }, 7000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadEvents() {
      try {
        const res = await fetch("/api/events")
        const data = await res.json()
        if (!cancelled && res.ok && Array.isArray(data)) {
          setEvents(
            (data as Event[])
              .filter((event) => event.status !== "cancelled" && !isEventHistory(event))
              .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
          )
        }
      } catch {
        if (!cancelled) setEvents([])
      } finally {
        if (!cancelled) setEventsLoading(false)
      }
    }

    void loadEvents()
    return () => {
      cancelled = true
    }
  }, [])

  const slide = slides[index]

  return (
    <div className="min-h-screen bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />

      <section className="relative h-[420px] overflow-hidden bg-[#07141c] sm:h-[480px]">
        <img
          src="/pecamp-hero.gif"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-80"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/35 to-black/25" />
        <div className="relative mx-auto flex h-full max-w-4xl flex-col items-center justify-center px-6 text-center text-white">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-[#7ec8ef] sm:text-sm">
            {slide.kicker}
          </p>
          <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">{slide.title}</h1>
          <p className="mt-4 max-w-2xl text-sm text-white/90 sm:text-lg">{slide.body}</p>
        </div>
        <button
          type="button"
          aria-label="Previous"
          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-black/30 p-2 text-white hover:bg-black/50"
          onClick={() => setIndex((current) => (current - 1 + slides.length) % slides.length)}
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <button
          type="button"
          aria-label="Next"
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-black/30 p-2 text-white hover:bg-black/50"
          onClick={() => setIndex((current) => (current + 1) % slides.length)}
        >
          <ChevronRight className="h-6 w-6" />
        </button>
        <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2">
          {slides.map((item, itemIndex) => (
            <button
              key={item.title}
              type="button"
              aria-label={`Slide ${itemIndex + 1}`}
              onClick={() => setIndex(itemIndex)}
              className={`h-1.5 rounded-full transition-all ${
                itemIndex === index ? "w-8 bg-white" : "w-5 bg-white/50"
              }`}
            />
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_320px] lg:px-8">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#1d4f91]">
            About the society
          </p>
          <h2 className="mt-2 text-3xl font-bold text-[#212529] dark:text-foreground sm:text-4xl">
            Information retrieval and knowledge management
          </h2>
          <div className="mt-6 space-y-4 text-[17px] leading-relaxed text-[#343a40] dark:text-muted-foreground">
            <p>
              PECAMP was founded in 2006. Members include academicians and professionals
              who work in information retrieval, knowledge management, and related fields.
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>Sustain professional interest in information retrieval and knowledge management.</li>
              <li>Support training, research, and professional development.</li>
              <li>Provide a channel for cooperation among members.</li>
              <li>Encourage research and share knowledge across the society.</li>
            </ul>
          </div>
          <Button asChild className="mt-8 bg-[#26aae1] text-white hover:bg-[#1b92c4]">
            <Link href="/about">Learn more</Link>
          </Button>
        </div>

        <aside className="h-fit border border-[#e9ecef] bg-[#f8f9fa] p-5 dark:border-border dark:bg-card">
          <h3 className="text-sm font-bold uppercase tracking-wide text-[#212529] dark:text-foreground">Announcements</h3>
          <div className="mt-4 space-y-4">
            <div>
              <h4 className="font-semibold text-[#1d4f91]">Member portal is open</h4>
              <p className="mt-1 text-sm text-[#495057] dark:text-muted-foreground">
                Sign in to manage your profile, payments, events, and certificate.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-[#1d4f91]">Renew your membership</h4>
              <p className="mt-1 text-sm text-[#495057] dark:text-muted-foreground">
                Active members can submit a renewal and track payment verification online.
              </p>
            </div>
          </div>
          <Link href="/login" className="mt-4 inline-block text-sm font-medium text-[#007bff] hover:underline">
            Sign in to read more
          </Link>
        </aside>
      </section>

      <section id="activities" className="border-t border-[#e9ecef] bg-[#f8f9fa] py-14 dark:border-border dark:bg-muted/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold text-[#212529] dark:text-foreground">Activities</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[#495057] dark:text-muted-foreground">
            Upcoming PECAMP events, seminars, and workshops. Anyone can view the schedule. Sign in to register.
          </p>
          {eventsLoading ? (
            <p className="mt-10 text-center text-sm text-[#495057] dark:text-muted-foreground">Loading activities...</p>
          ) : events.length === 0 ? (
            <p className="mt-10 text-center text-sm text-[#495057] dark:text-muted-foreground">No upcoming activities at the moment.</p>
          ) : (
            <div className="mt-10 grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => {
                const registrationPercentage = event.capacity
                  ? (event.registered / event.capacity) * 100
                  : 0
                return (
                  <article
                    key={event.id}
                    className="flex h-full flex-col overflow-hidden border border-[#e9ecef] bg-white shadow-sm dark:border-border dark:bg-card"
                  >
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <Badge className={eventTypeColors[event.type] ?? eventTypeColors.other}>{event.type}</Badge>
                        <StatusBadge status={event.status} />
                      </div>
                      <h3 className="mt-3 line-clamp-2 min-h-[3.5rem] text-lg font-bold leading-7">{event.title}</h3>
                      <p className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm text-[#495057] dark:text-muted-foreground">
                        {event.description}
                      </p>
                      <div className="mt-4 space-y-2 text-sm text-[#495057] dark:text-muted-foreground">
                        <div className="flex h-5 items-center gap-2">
                          <Calendar className="h-4 w-4 shrink-0" />
                          <span className="truncate">
                            {new Date(event.date).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                        <div className="flex h-5 items-center gap-2">
                          <Clock className="h-4 w-4 shrink-0" />
                          <span className="truncate">{formatEventTimeRange(event.time, event.endTime)}</span>
                        </div>
                        <div className="flex h-5 items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </div>
                        <p className="min-h-10 line-clamp-2">{formatEventHostingLabel(event)}</p>
                      </div>
                      <div className="mt-4">
                        <div className="mb-1 flex items-center justify-between text-sm">
                          <span className="text-[#495057] dark:text-muted-foreground">Registration</span>
                          <span className="font-medium">{event.registered}/{event.capacity}</span>
                        </div>
                        <Progress value={registrationPercentage} className="h-2" />
                      </div>
                      <div className="mt-auto flex min-h-6 flex-wrap items-center gap-2 pt-4">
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
                      <Button
                        variant="outline"
                        className="mt-4"
                        onClick={() => setSelectedEvent(event)}
                      >
                        View Details
                      </Button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <h3 className="mt-14 text-center text-2xl font-bold text-[#212529] dark:text-foreground">Services</h3>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {activities.map((item) => (
              <article
                key={item.title}
                className={`flex flex-col border border-[#e9ecef] border-t-4 bg-white p-5 shadow-sm dark:border-border dark:bg-card ${item.accent}`}
              >
                <item.icon className="h-6 w-6 text-[#343a40] dark:text-foreground" />
                <h3 className="mt-3 text-lg font-bold">{item.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[#495057] dark:text-muted-foreground">{item.description}</p>
                <Link href={item.href} className="mt-4 text-sm font-medium text-[#007bff] hover:underline">
                  Learn more
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <Dialog open={Boolean(selectedEvent)} onOpenChange={(open) => { if (!open) setSelectedEvent(null) }}>
        <DialogContent className="max-w-2xl">
          {selectedEvent && (
            <>
              <DialogHeader className="pr-8">
                <DialogTitle className="text-xl">{selectedEvent.title}</DialogTitle>
                <DialogDescription>{selectedEvent.description}</DialogDescription>
                <StatusBadge status={selectedEvent.status} className="w-fit" />
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  {new Date(selectedEvent.date).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}{" "}
                  at {formatEventTimeRange(selectedEvent.time, selectedEvent.endTime)}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  {selectedEvent.location}
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" />
                  {selectedEvent.registered}/{selectedEvent.capacity} registered
                </div>
                <p className="text-muted-foreground">{formatEventHostingLabel(selectedEvent)}</p>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setSelectedEvent(null)}>Close</Button>
                <Button asChild>
                  <Link href="/login">Sign in to register</Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <section id="committee" className="border-t border-[#e9ecef] bg-white py-14 dark:border-border dark:bg-background">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-sm font-semibold uppercase tracking-[0.18em] text-[#1d4f91]">
            About PECAMP
          </p>
          <h2 className="mt-2 text-center text-3xl font-bold text-[#212529] dark:text-foreground">Committee</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-[#495057] dark:text-muted-foreground">
            Members of the PECAMP committee.
          </p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {committeeMembers.map((member) => (
              <article
                key={member.email}
                className="flex h-full flex-col overflow-hidden border border-[#e9ecef] bg-white text-center shadow-sm dark:border-border dark:bg-card"
              >
                <img
                  src={member.photo}
                  alt={member.name}
                  className="h-[320px] w-full object-cover object-top"
                />
                <div className="flex flex-1 flex-col px-5 py-5">
                  <h3 className="text-lg font-bold text-[#212529] dark:text-foreground">{member.name}</h3>
                  <p className="mt-1 text-sm font-medium text-[#6c757d] dark:text-muted-foreground">{member.role}</p>
                  <p className="mt-2 text-sm text-[#495057] dark:text-muted-foreground">{member.institution}</p>
                </div>
                <div className="border-t border-[#e9ecef] bg-[#f8f9fa] px-4 py-3 dark:border-border dark:bg-muted/50">
                  <a
                    href={`mailto:${member.email}`}
                    className="text-sm font-medium text-[#007bff] hover:underline"
                  >
                    {member.email}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-[#e9ecef] bg-white py-14 dark:border-border dark:bg-background">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_auto] lg:px-8">
          <p className="text-[17px] leading-relaxed text-[#343a40] dark:text-muted-foreground">
            PECAMP welcomes academicians and professionals in information retrieval and
            knowledge management. Create an account to apply, or sign in if you are already a member.
          </p>
          <Button asChild size="lg" className="bg-[#76c046] text-white hover:bg-[#68aa3d]">
            <Link href="/register">Become Member</Link>
          </Button>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
