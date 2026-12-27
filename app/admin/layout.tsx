"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { PortalLayout, type NavItem } from "@/components/portal-layout"
import {
  LayoutDashboard,
  Users,
  Calendar,
  CreditCard,
  Megaphone,
  FileText,
  Shield,
  Award,
} from "lucide-react"

const adminNavItems: NavItem[] = [
  { title: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { title: "Members", href: "/admin/members", icon: Users },
  { title: "Payment", href: "/admin/payments", icon: CreditCard },
  { title: "Events", href: "/admin/events", icon: Calendar },
  { title: "Communication", href: "/admin/communication", icon: Megaphone },
  { title: "Reports", href: "/admin/reports", icon: FileText },
  { title: "Certificates", href: "/admin/certificates", icon: Award },
]

type AdminProfile = {
  name: string
  email: string
  isSuperAdmin: boolean
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const [profile, setProfile] = React.useState<AdminProfile>({
    name: "Administrator",
    email: "admin@pecamp.org",
    isSuperAdmin: false,
  })

  React.useEffect(() => {
    let cancelled = false

    async function loadProfile() {
      try {
        const res = await fetch("/api/admin/me")
        if (res.status === 401) {
          router.replace("/login")
          return
        }
        if (!res.ok) return
        const data = (await res.json()) as AdminProfile
        if (!cancelled) {
          setProfile({
            name: data.name,
            email: data.email,
            isSuperAdmin: Boolean(data.isSuperAdmin),
          })
        }
      } catch {
        // Keep the default header details if the profile request fails.
      }
    }

    void loadProfile()
    window.addEventListener("admin-profile-updated", loadProfile)
    return () => {
      cancelled = true
      window.removeEventListener("admin-profile-updated", loadProfile)
    }
  }, [router])

  const navItems = profile.isSuperAdmin
    ? [...adminNavItems, { title: "Admins", href: "/admin/admins", icon: Shield }]
    : adminNavItems

  return (
    <PortalLayout
      navItems={navItems}
      portalTitle="Admin Portal"
      portalType="admin"
      user={{
        name: profile.name,
        email: profile.email,
        role: profile.isSuperAdmin ? "Super Admin" : "Administrator",
      }}
    >
      {children}
    </PortalLayout>
  )
}
