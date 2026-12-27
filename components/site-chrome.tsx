"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { Menu, X } from "lucide-react"
import { cn } from "@/lib/utils"

const links = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/#activities", label: "Activities" },
  { href: "/#committee", label: "Committee" },
  { href: "/register", label: "Join Us" },
]

export function PecampLogo({ className }: { className?: string }) {
  return (
    <img
      src="/pecamp-logo.png"
      alt="PECAMP"
      className={cn("h-12 w-auto", className)}
    />
  )
}

export function SiteHeader() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [logoHref, setLogoHref] = useState("/")

  useEffect(() => {
    let cancelled = false

    async function loadSession() {
      try {
        const res = await fetch("/api/auth/session")
        if (!res.ok) return
        const data = (await res.json()) as {
          authenticated?: boolean
          dashboardUrl?: string
        }
        if (!cancelled && data.authenticated && data.dashboardUrl) {
          setLogoHref(data.dashboardUrl)
        }
      } catch {
        // Keep the public home link if the session check fails.
      }
    }

    void loadSession()
    return () => {
      cancelled = true
    }
  }, [])

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/"
    if (href.startsWith("/#")) return false
    return pathname === href || pathname.startsWith(href + "/")
  }

  return (
    <header className="sticky top-0 z-50 bg-[#343a40] text-white">
      <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href={logoHref} className="shrink-0" onClick={() => setOpen(false)}>
          <PecampLogo />
        </Link>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded border border-white/25 px-3 py-2 text-white/90 hover:bg-white/10 lg:hidden"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "px-3 py-2 text-[15px] text-white/80 transition-colors hover:text-white",
                isActive(link.href) && "text-white"
              )}
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/login"
            className="ml-2 rounded border border-white/30 px-3 py-1.5 text-sm text-white hover:bg-white/10"
          >
            Login
          </Link>
        </nav>
      </div>

      {open && (
        <nav className="border-t border-white/10 bg-[#343a40] px-4 py-3 lg:hidden">
          <div className="mx-auto flex max-w-7xl flex-col">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="border-b border-white/10 py-3 text-white/90"
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/login"
              onClick={() => setOpen(false)}
              className="py-3 text-white"
            >
              Login
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="bg-[#343a40] py-8 text-center text-sm text-white/75">
      <p>ROS Registration Number: PPM-004-10-04092007</p>
      <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
        <Link href="/terms" className="hover:text-white">
          Terms of Service
        </Link>
        <span aria-hidden="true">·</span>
        <Link href="/privacy" className="hover:text-white">
          Privacy Policy
        </Link>
      </p>
      <p className="mt-1">Copyright © {new Date().getFullYear()} PECAMP.org</p>
    </footer>
  )
}
