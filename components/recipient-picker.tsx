"use client"

import * as React from "react"
import { Check, ChevronDown, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { matchesSearchQuery } from "@/lib/member-search"
import { cn } from "@/lib/utils"

export type PickerRecipient = {
  id: string
  name: string
  icPassport?: string
  applicationId?: string
  certificateNumber?: string | null
  institution?: string
  email?: string
  role?: "admin" | "member"
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function recipientDetails(recipient: PickerRecipient) {
  return recipient.institution || recipient.email || "Recipient"
}

function compareRecipientsByName(a: PickerRecipient, b: PickerRecipient) {
  if (a.role === "admin" && b.role !== "admin") return -1
  if (b.role === "admin" && a.role !== "admin") return 1
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" })
}

export function RecipientPicker({
  recipients,
  value,
  onChange,
  placeholder = "Select a recipient",
}: {
  recipients: PickerRecipient[]
  value: string
  onChange: (id: string) => void
  placeholder?: string
}) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const selected = recipients.find((recipient) => recipient.id === value)

  const filtered = recipients
    .filter((recipient) =>
      matchesSearchQuery(query, [
        recipient.name,
        recipient.icPassport,
        recipient.applicationId,
        recipient.certificateNumber,
        recipient.institution,
        recipient.email,
        recipient.role === "admin" ? "admin PECAMP" : "",
      ])
    )
    .sort(compareRecipientsByName)

  React.useEffect(() => {
    if (!open) return

    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setQuery("")
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation()
        setOpen(false)
        setQuery("")
      }
    }

    document.addEventListener("pointerdown", handlePointerDown)
    document.addEventListener("keydown", handleKeyDown, true)
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown)
      document.removeEventListener("keydown", handleKeyDown, true)
    }
  }, [open])

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((current) => !current)}
        className="flex h-11 w-full items-center justify-between gap-3 rounded-md border bg-background px-3 text-left shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {selected ? (
          <span className="flex min-w-0 items-center gap-2">
            <Avatar className="h-7 w-7">
              <AvatarFallback className="text-[10px]">
                {initials(selected.name)}
              </AvatarFallback>
            </Avatar>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">
                {selected.name}
                {selected.role === "admin" ? " · Admin" : ""}
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {recipientDetails(selected)}
              </span>
            </span>
          </span>
        ) : (
          <span className="truncate text-sm text-muted-foreground">{placeholder}</span>
        )}
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>

      {open ? (
        <div className="absolute z-[70] mt-1 w-full rounded-md border bg-popover p-2 text-popover-foreground shadow-md">
          <div className="relative mb-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, IC, member ID, or institution"
              className="pl-9"
              autoFocus
            />
          </div>
          <div
            ref={listRef}
            role="listbox"
            className="max-h-56 overflow-y-auto overscroll-contain rounded-md border"
            onWheel={(event) => event.stopPropagation()}
          >
            {filtered.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                No matching recipients
              </p>
            ) : (
              filtered.map((recipient) => (
                <button
                  key={recipient.id}
                  type="button"
                  role="option"
                  aria-selected={value === recipient.id}
                  onClick={() => {
                    onChange(recipient.id)
                    setQuery("")
                    setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-muted/60",
                    recipient.role === "admin" && "bg-primary/5",
                    value === recipient.id && "bg-muted"
                  )}
                >
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">{initials(recipient.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {recipient.name}
                      {recipient.role === "admin" ? " · Admin" : ""}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {recipientDetails(recipient)}
                    </p>
                  </div>
                  {value === recipient.id ? <Check className="h-4 w-4 text-primary" /> : null}
                </button>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
