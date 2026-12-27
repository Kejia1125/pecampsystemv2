"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Menu,
  Settings,
  LogOut,
  User,
  Moon,
  Sun,
  X,
  type LucideIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { Badge } from "@/components/ui/badge"
import { NotificationBell } from "@/components/notification-bell"
import { PecampLogo, SiteFooter } from "@/components/site-chrome"
import { IdleSessionGuard } from "@/components/idle-session-guard"

export interface NavItem {
  title: string
  href: string
  icon: LucideIcon
  badge?: number
}

interface PortalLayoutProps {
  children: React.ReactNode
  navItems: NavItem[]
  portalTitle: string
  portalType: "admin" | "member"
  user: {
    name: string
    email: string
    avatar?: string
    role?: string
  }
}

export function PortalLayout({
  children,
  navItems,
  portalTitle,
  portalType,
  user,
}: PortalLayoutProps) {
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const dashboardHref =
    portalType === "admin" ? "/admin/dashboard" : "/member/dashboard"

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className="flex min-h-screen flex-col bg-[#f8f9fa] text-[#212529] dark:bg-background dark:text-foreground">
      <IdleSessionGuard />
      <header className="sticky top-0 z-50 bg-[#343a40] text-white">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href={dashboardHref} className="shrink-0">
              <PecampLogo />
            </Link>
            <span className="hidden text-sm text-white/70 sm:inline">{portalTitle}</span>
          </div>

          <div className="flex items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="text-white/80 hover:bg-white/10 hover:text-white"
            >
              <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Toggle theme</span>
            </Button>

            <div className="text-white [&_button]:text-white [&_button]:hover:bg-white/10">
              <NotificationBell portalType={portalType} />
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 gap-2 rounded-full px-1.5 text-white hover:bg-white/10">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={user.avatar} alt={user.name} />
                    <AvatarFallback className="bg-[#26aae1] text-xs text-white">{initials}</AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-[140px] truncate text-sm lg:inline">{user.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user.name}</p>
                    <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href={portalType === "admin" ? "/admin/profile" : "/member/profile"}>
                    <User className="mr-2 h-4 w-4" />
                    Profile
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link href={portalType === "admin" ? "/admin/settings" : "/member/profile"}>
                    <Settings className="mr-2 h-4 w-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="cursor-pointer text-destructive focus:text-destructive"
                  onClick={async () => {
                    await fetch("/api/auth/logout", { method: "POST" })
                    window.location.href = "/"
                  }}
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/10 lg:hidden"
              onClick={() => setMobileOpen((value) => !value)}
              aria-label="Toggle navigation"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        <nav className="hidden border-t border-white/10 lg:block">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-1 px-4 sm:px-6">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 border-b-2 border-transparent px-3 py-3 text-sm text-white/75 hover:text-white",
                    isActive && "border-[#76c046] text-white"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.title}
                  {item.badge !== undefined && item.badge > 0 && (
                    <Badge className="h-5 bg-[#26aae1] px-1.5 text-white">{item.badge}</Badge>
                  )}
                </Link>
              )
            })}
          </div>
        </nav>

        {mobileOpen && (
          <nav className="border-t border-white/10 px-4 py-2 lg:hidden">
            {navItems.map((item) => {
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-3 border-b border-white/10 py-3 text-sm text-white/85",
                    isActive && "text-white"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.title}
                </Link>
              )
            })}
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
      <SiteFooter />
    </div>
  )
}
