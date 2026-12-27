"use client"

import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { MEMBER_SEARCH_PLACEHOLDER } from "@/lib/member-search"
import { cn } from "@/lib/utils"

type SearchBarProps = {
  value: string
  onChange: (value: string) => void
  className?: string
  inputClassName?: string
  placeholder?: string
  onSubmit?: () => void
  variant?: "default" | "header"
}

export function SearchBar({
  value,
  onChange,
  className,
  inputClassName,
  placeholder = MEMBER_SEARCH_PLACEHOLDER,
  onSubmit,
  variant = "default",
}: SearchBarProps) {
  const isHeader = variant === "header"

  return (
    <div className={cn("relative w-full", className)}>
      <Search
        className={cn(
          "pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2",
          isHeader ? "text-white/50" : "text-muted-foreground"
        )}
      />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSubmit?.()
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className={cn(
          "h-9 pl-9",
          isHeader &&
            "border-white/15 bg-white/10 text-white placeholder:text-white/50 focus-visible:ring-white/30",
          inputClassName
        )}
      />
    </div>
  )
}
