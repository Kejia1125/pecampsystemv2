"use client"

import * as React from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const OTHER_VALUE = "__other__"

type OrganisationFieldProps = {
  id: string
  label?: string
  value: string
  onChange: (value: string) => void
  error?: string
  required?: boolean
}

export function OrganisationField({
  id,
  label = "Organisation",
  value,
  onChange,
  error,
  required = true,
}: OrganisationFieldProps) {
  const [organisations, setOrganisations] = React.useState<string[]>([])
  const [otherSelected, setOtherSelected] = React.useState(false)
  const [customValue, setCustomValue] = React.useState("")

  React.useEffect(() => {
    let cancelled = false

    async function loadOrganisations() {
      try {
        const res = await fetch("/api/organisations")
        const data = await res.json()
        if (!cancelled && res.ok) {
          setOrganisations(data.organisations ?? [])
        }
      } catch {
        if (!cancelled) setOrganisations([])
      }
    }

    void loadOrganisations()
    return () => {
      cancelled = true
    }
  }, [])

  React.useEffect(() => {
    if (!value) {
      return
    }

    const matched = organisations.find(
      (organisation) => organisation.toLowerCase() === value.trim().toLowerCase()
    )
    if (matched) {
      setOtherSelected(false)
      setCustomValue("")
      return
    }

    if (organisations.length > 0) {
      setOtherSelected(true)
      setCustomValue(value)
    }
  }, [organisations, value])

  const selectedValue = otherSelected
    ? OTHER_VALUE
    : organisations.find(
        (organisation) => organisation.toLowerCase() === value.trim().toLowerCase()
      ) ?? ""

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}
        {required ? " *" : ""}
      </Label>
      <Select
        value={selectedValue || undefined}
        onValueChange={(next) => {
          if (next === OTHER_VALUE) {
            setOtherSelected(true)
            onChange(customValue)
            return
          }
          setOtherSelected(false)
          setCustomValue("")
          onChange(next)
        }}
      >
        <SelectTrigger id={id} className={`w-full ${error ? "border-destructive" : ""}`}>
          <SelectValue placeholder="Select organisation" />
        </SelectTrigger>
        <SelectContent>
          {organisations.map((organisation) => (
            <SelectItem key={organisation} value={organisation}>
              {organisation}
            </SelectItem>
          ))}
          <SelectItem value={OTHER_VALUE}>Other</SelectItem>
        </SelectContent>
      </Select>
      {otherSelected && (
        <Input
          id={`${id}-manual`}
          placeholder="Enter your organisation"
          value={customValue}
          onChange={(e) => {
            setCustomValue(e.target.value)
            onChange(e.target.value)
          }}
          className={error ? "border-destructive" : ""}
        />
      )}
      {otherSelected && (
        <p className="text-xs text-muted-foreground">
          If your organisation is not in the list, enter it manually.
        </p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  )
}
