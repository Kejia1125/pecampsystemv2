import type { ReactNode } from "react"
import Link from "next/link"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"

export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string
  updated: string
  children: ReactNode
}) {
  return (
    <div className="min-h-screen bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-sm text-muted-foreground">PECAMP membership portal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">Last updated: {updated}</p>
        <div className="prose-legal mt-8 space-y-8 text-[15px] leading-7 text-[#343a40] dark:text-foreground/90">
          {children}
        </div>
        <p className="mt-10 text-sm text-muted-foreground">
          See also{" "}
          <Link href="/terms" className="text-primary hover:underline">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-primary hover:underline">
            Privacy Policy
          </Link>
          .
        </p>
      </main>
      <SiteFooter />
    </div>
  )
}

export function LegalSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold text-[#212529] dark:text-foreground">{title}</h2>
      {children}
    </section>
  )
}
