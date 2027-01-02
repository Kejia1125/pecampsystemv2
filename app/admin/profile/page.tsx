"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  getPasswordPolicyError,
  PASSWORD_POLICY_HINT,
} from "@/lib/password-policy"
import { LoadingState } from "@/components/loading-state"
import { PasswordInput } from "@/components/password-input"
import { getInitials } from "@/lib/member-profile"
import {
  Briefcase,
  Camera,
  IdCard,
  Lock,
  Mail,
  Moon,
  Pencil,
  Shield,
  Sun,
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
  const { theme, setTheme } = useTheme()
  const [profile, setProfile] = React.useState<AdminProfile | null>(null)
  const [isLoading, setIsLoading] = React.useState(true)
  const [editOpen, setEditOpen] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)
  const [isChangingPassword, setIsChangingPassword] = React.useState(false)
  const [form, setForm] = React.useState({
    name: "",
    email: "",
    icPassport: "",
    position: "",
  })
  const [passwordForm, setPasswordForm] = React.useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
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
      toast.success("Profile updated successfully")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update profile")
    } finally {
      setIsSaving(false)
    }
  }

  const handleChangePassword = async () => {
    const passwordError = getPasswordPolicyError(passwordForm.newPassword)
    if (passwordError) {
      toast.error(passwordError)
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New passwords do not match")
      return
    }

    setIsChangingPassword(true)
    try {
      const res = await fetch("/api/admin/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to change password")

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      })
      toast.success("Password changed successfully")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to change password")
    } finally {
      setIsChangingPassword(false)
    }
  }

  if (isLoading) {
    return <LoadingState message="Loading profile..." />
  }

  if (!profile) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        Unable to load the admin profile.
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Profile</h1>
        <p className="text-muted-foreground">
          View and update your administrator account details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
            <div className="relative">
              <Avatar className="h-28 w-28 border-4 border-background shadow-md">
                <AvatarFallback className="text-2xl">
                  {getInitials(profile.name)}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => toast.info("Photo upload coming soon")}
                className="absolute bottom-1 right-1 flex h-8 w-8 items-center justify-center rounded-full bg-blue-500 text-white shadow-md transition-colors hover:bg-blue-600"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>

            <h2 className="mt-5 text-xl font-bold">{profile.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{profile.email}</p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <Badge className="bg-emerald-500/15 text-emerald-700">
                {profile.isActive ? "Active" : "Inactive"}
              </Badge>
              <Badge variant="secondary">{profile.roleLabel}</Badge>
            </div>

            <div className="mt-6 grid w-full grid-cols-2 gap-2 border-t pt-6">
              <div>
                <p className="text-xl font-bold">{profile.position || "—"}</p>
                <p className="text-xs text-muted-foreground">Position</p>
              </div>
              <div className="border-l">
                <p className="text-xl font-bold">
                  {profile.isSuperAdmin ? "Full" : "Admin"}
                </p>
                <p className="text-xs text-muted-foreground">Access</p>
              </div>
            </div>

            <Button className="mt-6 w-full" onClick={openEdit}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit Profile
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-6">
            <Tabs defaultValue="info" className="w-full">
              <TabsList className="mb-6 grid h-auto w-full grid-cols-4">
                <TabsTrigger value="info" className="gap-2">
                  <User className="h-4 w-4" />
                  Info
                </TabsTrigger>
                <TabsTrigger value="account" className="gap-2">
                  <IdCard className="h-4 w-4" />
                  Account
                </TabsTrigger>
                <TabsTrigger value="security" className="gap-2">
                  <Lock className="h-4 w-4" />
                  Security
                </TabsTrigger>
                <TabsTrigger value="preferences" className="gap-2">
                  <Sun className="h-4 w-4" />
                  Preferences
                </TabsTrigger>
              </TabsList>

              <TabsContent value="info" className="space-y-8">
                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-lg font-semibold">
                    <User className="h-5 w-5" />
                    Personal Details
                  </h3>
                  <div className="divide-y">
                    <DetailRow icon={User} label="Full Name" value={profile.name} />
                    <DetailRow
                      icon={IdCard}
                      label="IC/Passport Number"
                      value={profile.icPassport}
                    />
                    <DetailRow icon={Mail} label="Email" value={profile.email} />
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-lg font-semibold">
                    <Briefcase className="h-5 w-5" />
                    Administrator Details
                  </h3>
                  <div className="divide-y">
                    <DetailRow
                      icon={Briefcase}
                      label="Position"
                      value={profile.position}
                    />
                    <DetailRow icon={Shield} label="Role" value={profile.roleLabel} />
                    <DetailRow
                      icon={Shield}
                      label="Account Status"
                      value={profile.isActive ? "Active" : "Inactive"}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="account" className="space-y-6">
                <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 px-4 py-4">
                  <div>
                    <p className="flex items-center gap-2 font-semibold">
                      <Shield className="h-5 w-5" />
                      {profile.roleLabel}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {profile.isSuperAdmin
                        ? "Full administrator access"
                        : "Administrator access to the PECAMP portal"}
                    </p>
                  </div>
                  <Badge className="bg-emerald-500/15 text-emerald-700">
                    {profile.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Position</p>
                    <p className="mt-1 font-semibold">{profile.position || "—"}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="mt-1 font-semibold break-words">{profile.email}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">IC/Passport Number</p>
                    <p className="mt-1 font-semibold">{profile.icPassport || "—"}</p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Access</p>
                    <p className="mt-1 font-semibold">
                      {profile.isSuperAdmin ? "Super Admin" : "Administrator"}
                    </p>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="security" className="space-y-4">
                <div className="rounded-lg border p-4">
                  <div className="mb-4 flex items-center gap-2">
                    <Lock className="h-4 w-4 text-muted-foreground" />
                    <h3 className="font-semibold">Change Password</h3>
                  </div>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="currentPassword">Current Password</Label>
                      <PasswordInput
                        id="currentPassword"
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            currentPassword: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="newPassword">New Password</Label>
                      <PasswordInput
                        id="newPassword"
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            newPassword: e.target.value,
                          }))
                        }
                      />
                      <p className="text-xs text-muted-foreground">{PASSWORD_POLICY_HINT}</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword">Confirm New Password</Label>
                      <PasswordInput
                        id="confirmPassword"
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            confirmPassword: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <Button
                      onClick={() => void handleChangePassword()}
                      disabled={isChangingPassword}
                    >
                      {isChangingPassword ? "Updating..." : "Update Password"}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="preferences" className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="flex items-center gap-3">
                    {theme === "dark" ? (
                      <Moon className="h-5 w-5 text-muted-foreground" />
                    ) : (
                      <Sun className="h-5 w-5 text-muted-foreground" />
                    )}
                    <div>
                      <p className="font-medium">Dark Mode</p>
                      <p className="text-sm text-muted-foreground">
                        Toggle between light and dark theme
                      </p>
                    </div>
                  </div>
                  <Switch
                    checked={theme === "dark"}
                    onCheckedChange={(checked) =>
                      setTheme(checked ? "dark" : "light")
                    }
                  />
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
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
              <Label htmlFor="admin-email">Email Address</Label>
              <Input
                id="admin-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-ic">IC/Passport Number</Label>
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
