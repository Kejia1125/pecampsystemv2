"use client"

import { PortalLayout, type NavItem } from "@/components/portal-layout"
import { MemberProfileProvider, useMemberProfile } from "@/components/member-profile-provider"
import { MembershipAccessBanner } from "@/components/membership-access-banner"
import {
  LayoutDashboard,
  Calendar,
  CreditCard,
  Megaphone,
  MessageSquare,
  Mail,
  Award,
} from "lucide-react"

const memberNavItems: NavItem[] = [
  { title: "Dashboard", href: "/member/dashboard", icon: LayoutDashboard },
  { title: "Events", href: "/member/events", icon: Calendar },
  { title: "Forums", href: "/member/forums", icon: MessageSquare },
  { title: "Messages", href: "/member/messages", icon: Mail },
  { title: "Payment", href: "/member/payment", icon: CreditCard },
  { title: "Certificates", href: "/member/certificates", icon: Award },
  { title: "Announcements", href: "/member/announcements", icon: Megaphone },
]

function MemberLayoutContent({ children }: { children: React.ReactNode }) {
  const { profile, isLoading } = useMemberProfile()

  return (
    <PortalLayout
      navItems={memberNavItems}
      portalTitle="Member Portal"
      portalType="member"
      user={{
        name: isLoading ? "Loading..." : profile?.fullName ?? "Member",
        email: profile?.email ?? "",
        avatar: undefined,
        role: profile?.membershipLabel ?? profile?.membershipType ?? "member",
      }}
    >
      <MembershipAccessBanner />
      {children}
    </PortalLayout>
  )
}

export default function MemberLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <MemberProfileProvider>
      <MemberLayoutContent>{children}</MemberLayoutContent>
    </MemberProfileProvider>
  )
}
