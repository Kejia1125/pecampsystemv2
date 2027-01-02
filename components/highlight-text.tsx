"use client"

import { Fragment } from "react"

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function HighlightText({
  text,
  query,
}: {
  text: string
  query: string
}) {
  const needle = query.trim()
  if (!needle) return <>{text}</>

  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, "ig"))
  return (
    <>
      {parts.map((part, index) =>
        part.toLowerCase() === needle.toLowerCase() ? (
          <mark
            key={`${part}-${index}`}
            className="rounded-sm bg-amber-200 px-0.5 text-foreground dark:bg-amber-500/40"
          >
            {part}
          </mark>
        ) : (
          <Fragment key={`${part}-${index}`}>{part}</Fragment>
        )
      )}
    </>
  )
}
