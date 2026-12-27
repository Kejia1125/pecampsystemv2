"use client"

import * as React from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Briefcase,
  IdCard,
  Mail,
  Pencil,
  Settings,
  Shield,
  User,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"

type AdminProfile = {
  id: string
  name: string
  email: string
  icPassport: string
  position: string
  isSuperAdmin: boolean
  isActive: boolean
  roleLabel: string
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-4 py-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="mt-0.5 font-medium break-words">{value || "—"}</p>
      </div>
    </div>
  )
}

export default function AdminProfilePage() {
  const [profile, setProfile] = React.useState<AdminProfile | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [editOpen, setEditOpen] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    icPassport: "",
    position: "",
  })

  const loadProfile = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/me")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load profile")
      setProfile(data as AdminProfile)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load profile")
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  const openEdit = () => {
    if (!profile) return
    setForm({
      name: profile.name,
      email: profile.email,
      icPassport: profile.icPassport,
      position: profile.position,
    })
    setEditOpen(true)
  }

  const saveProfile = async () => {
    const payload = form
    setEditOpen(false)
    setIsSaving(true)
    try {
      const res = await fetch("/api/admin/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update profile")
      setProfile(data as AdminProfile)
      window.dispatchEvent(new Event("admin-profile-updated"))
      toast.success("Profile updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile")
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <p className="text-muted-foreground">Loading profile...</p>
  }

  if (!profile) {
    return <p className="text-muted-foreground">Unable to load the admin profile.</p>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admin Profile</h1>
          <p className="text-muted-foreground">
            View and update your administrator account details.
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/admin/settings">
            <Settings className="mr-2 h-4 w-4" />
            Settings
          </Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardContent className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
            <Avatar className="h-28 w-28 border-4 border-background shadow-md">
              <AvatarFallback className="text-2xl">{getInitials(profile.name)}</AvatarFallback>
            </Avatar>
            <h2 className="mt-5 text-xl font-bold">{profile.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{profile.email}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Badge variant="secondary">{profile.roleLabel}</Badge>
              <Badge className="bg-emerald-500/15 text-emerald-700">
                {profile.isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
            <Button className="mt-6 w-full" onClick={openEdit}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit Profile
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <h3 className="mb-2 text-lg font-semibold">Account Details</h3>
            <div className="divide-y">
              <DetailRow icon={User} label="Full Name" value={profile.name} />
              <DetailRow icon={Mail} label="Email" value={profile.email} />
              <DetailRow
                icon={IdCard}
                label="IC / Passport"
                value={profile.icPassport}
              />
              <DetailRow icon={Briefcase} label="Position" value={profile.position} />
              <DetailRow icon={Shield} label="Role" value={profile.roleLabel} />
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="admin-name">Full Name</Label>
              <Input
                id="admin-name"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input
                id="admin-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-ic">IC / Passport</Label>
              <Input
                id="admin-ic"
                value={form.icPassport}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, icPassport: e.target.value }))
                }
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-position">Position</Label>
              <Input
                id="admin-position"
                value={form.position}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, position: e.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void saveProfile()} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
