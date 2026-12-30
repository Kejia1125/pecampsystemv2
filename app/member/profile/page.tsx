"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { StatusBadge } from "@/components/status-badge"
import { OrganisationField } from "@/components/organisation-field"
import { useMemberProfile } from "@/components/member-profile-provider"
import {
  formatMemberDate,
  getInitials,
  capitalize,
} from "@/lib/member-profile"
import {
  Camera,
  Pencil,
  RefreshCw,
  Check,
  User,
  Mail,
  Phone,
  Building2,
  Briefcase,
  Calendar,
  IdCard,
  Lock,
  Moon,
  Sun,
  Award,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"

const MEMBERSHIP_BENEFITS = [
  "Access to all community events and workshops",
  "Participation in member forums and discussions",
  "Access to member directory",
  "Monthly newsletter and updates",
]

function toDateInputValue(dateString: string) {
  if (!dateString) return ""
  const d = new Date(dateString)
  if (Number.isNaN(d.getTime())) return dateString.slice(0, 10)
  return d.toISOString().slice(0, 10)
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

export default function MemberProfilePage() {
  const { profile, isLoading, error, refresh } = useMemberProfile()
  const { theme, setTheme } = useTheme()
  const [stats, setStats] = useState({ events: 0, posts: 0 })
  const [editOpen, setEditOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [editForm, setEditForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    occupation: "",
    company: "",
    university: "",
    programmeOfStudy: "",
    fieldOfStudy: "",
    academicQualifications: "",
    professionalBackground: "",
    fieldOfExpertise: "",
  })
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  })

  useEffect(() => {
    if (!profile) return

    const loadStats = async () => {
      try {
        const [eventsRes, forumRes] = await Promise.all([
          fetch("/api/member/events"),
          fetch("/api/member/forum/threads"),
        ])
        const eventsData = await eventsRes.json()
        const forumData = await forumRes.json()

        const eventCount = eventsRes.ok
          ? (eventsData.registeredEventIds?.length ?? 0)
          : 0
        const postCount = forumRes.ok
          ? (forumData.threads as { authorId: string }[]).filter(
              (thread) => thread.authorId === profile.icPassport
            ).length
          : 0
        setStats({ events: eventCount, posts: postCount })
      } catch {
        setStats({ events: 0, posts: 0 })
      }
    }

    loadStats()
  }, [profile])

  useEffect(() => {
    if (profile) {
      setEditForm({
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
        dateOfBirth: toDateInputValue(profile.dateOfBirth),
        gender: profile.gender,
        occupation: profile.occupation,
        company: profile.company,
        university: profile.university ?? "",
        programmeOfStudy: profile.programmeOfStudy ?? "",
        fieldOfStudy: profile.fieldOfStudy ?? "",
        academicQualifications: profile.academicQualifications ?? "",
        professionalBackground: profile.professionalBackground ?? "",
        fieldOfExpertise: profile.fieldOfExpertise ?? "",
      })
    }
  }, [profile])

  const handleSaveProfile = async () => {
    const payload = {
      ...editForm,
      company:
        profile?.membershipType === "student"
          ? editForm.university.trim()
          : editForm.company,
    }
    setEditOpen(false)
    setIsSaving(true)
    try {
      const res = await fetch("/api/member/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update profile")

      await refresh()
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
      const res = await fetch("/api/member/me", {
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
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {error ?? "Unable to load your profile."}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Profile</h1>
        <p className="text-muted-foreground">
          View and update your membership account details.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="flex flex-col items-center px-6 pb-6 pt-8 text-center">
            <div className="relative">
              <Avatar className="h-28 w-28 border-4 border-background shadow-md">
                <AvatarFallback className="text-2xl">
                  {getInitials(profile.fullName)}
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

            <h2 className="mt-5 text-xl font-bold">{profile.fullName}</h2>
            {profile.memberId ? (
              <p className="mt-1 font-mono text-sm text-muted-foreground">
                {profile.memberId}
              </p>
            ) : null}
            <p className="mt-1 text-sm text-muted-foreground">{profile.email}</p>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <StatusBadge status={profile.status} />
              <Badge variant="secondary">{profile.membershipLabel}</Badge>
            </div>

            <div className="mt-6 grid w-full grid-cols-2 gap-2 border-t pt-6">
              <div>
                <p className="text-xl font-bold">{stats.events}</p>
                <p className="text-xs text-muted-foreground">Events</p>
              </div>
              <div className="border-l">
                <p className="text-xl font-bold">{stats.posts}</p>
                <p className="text-xs text-muted-foreground">Posts</p>
              </div>
            </div>

            <Button className="mt-6 w-full" onClick={() => setEditOpen(true)}>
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
                <TabsTrigger value="membership" className="gap-2">
                  <IdCard className="h-4 w-4" />
                  Membership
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
                    <DetailRow icon={User} label="Full Name" value={profile.fullName} />
                    <DetailRow
                      icon={IdCard}
                      label="Member ID"
                      value={profile.memberId ?? "—"}
                    />
                    <DetailRow
                      icon={IdCard}
                      label="IC/Passport Number"
                      value={profile.icPassport}
                    />
                    <DetailRow icon={Mail} label="Email" value={profile.email} />
                    <DetailRow icon={Phone} label="Phone" value={profile.phone} />
                    <DetailRow
                      icon={Calendar}
                      label="Date of Birth"
                      value={formatMemberDate(profile.dateOfBirth)}
                    />
                    <DetailRow
                      icon={User}
                      label="Gender"
                      value={capitalize(profile.gender)}
                    />
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 flex items-center gap-2 text-lg font-semibold">
                    <Briefcase className="h-5 w-5" />
                    Professional Details
                  </h3>
                  <div className="divide-y">
                    <DetailRow
                      icon={Briefcase}
                      label="Occupation"
                      value={profile.occupation}
                    />
                    {profile.membershipType === "student" ? (
                      <>
                        <DetailRow
                          icon={Building2}
                          label="University"
                          value={profile.university || profile.company || "—"}
                        />
                        <DetailRow
                          icon={Briefcase}
                          label="Programme of Study"
                          value={profile.programmeOfStudy || "—"}
                        />
                        <DetailRow
                          icon={Briefcase}
                          label="Relevant Field of Study"
                          value={profile.fieldOfStudy || "—"}
                        />
                      </>
                    ) : (
                      <>
                        <DetailRow
                          icon={Building2}
                          label="Organisation"
                          value={profile.company}
                        />
                        <DetailRow
                          icon={Briefcase}
                          label="Academic Qualifications"
                          value={profile.academicQualifications || "—"}
                        />
                        <DetailRow
                          icon={Briefcase}
                          label="Professional Background"
                          value={profile.professionalBackground || "—"}
                        />
                        <DetailRow
                          icon={Briefcase}
                          label="Relevant Field of Expertise"
                          value={profile.fieldOfExpertise || "—"}
                        />
                      </>
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="membership" className="space-y-6">
                <div className="flex items-center justify-between rounded-lg bg-emerald-500/10 px-4 py-4">
                  <div>
                    <p className="flex items-center gap-2 font-semibold">
                      <IdCard className="h-5 w-5" />
                      {profile.membershipLabel}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {profile.membershipType === "fellowship"
                        ? "Fellowship with no expiry"
                        : profile.isLifetime
                        ? "Lifetime membership with no expiry"
                        : "Active annual membership"}
                    </p>
                  </div>
                  <StatusBadge status={profile.status} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Member ID</p>
                    <p className="mt-1 font-mono font-semibold">
                      {profile.memberId ?? "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">
                      {profile.membershipType === "lifetime"
                        ? "Active Member Since"
                        : "Member Since"}
                    </p>
                    <p className="mt-1 font-semibold">
                      {profile.membershipType === "lifetime" && profile.memberSince
                        ? `${formatMemberDate(profile.memberSince)} (${profile.memberSinceYear})`
                        : formatMemberDate(profile.joinDate)}
                    </p>
                  </div>
                  {profile.membershipType === "lifetime" && (
                    <div className="rounded-lg border bg-muted/30 p-4">
                      <p className="text-sm text-muted-foreground">
                        Consecutive Years of Membership
                      </p>
                      <p className="mt-1 font-semibold">
                        {profile.consecutiveMembershipYears ?? "—"}
                      </p>
                    </div>
                  )}
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-sm text-muted-foreground">Expires On</p>
                    <p className="mt-1 font-semibold">
                      {profile.isLifetime
                        ? "No expiry"
                        : formatMemberDate(profile.expiryDate)}
                    </p>
                  </div>
                </div>

                <div>
                  <h3 className="mb-4 flex items-center gap-2 font-semibold">
                    <Award className="h-5 w-5" />
                    Membership Benefits
                  </h3>
                  <ul className="space-y-3">
                    {MEMBERSHIP_BENEFITS.map((benefit) => (
                      <li key={benefit} className="flex items-start gap-3">
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Check className="h-3 w-3" />
                        </div>
                        <span className="text-sm text-muted-foreground">{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {profile.membershipType === "student" && (
                  <div className="space-y-3 rounded-lg border p-4">
                    <p className="font-semibold">Student Status Proof</p>
                    {profile.studentProof ? (
                      <a
                        href={profile.studentProof.viewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary underline"
                      >
                        {profile.studentProof.originalName}
                      </a>
                    ) : (
                      <p className="text-sm text-muted-foreground">No student proof uploaded yet.</p>
                    )}
                    <Input
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={async (event) => {
                        const file = event.target.files?.[0]
                        if (!file) return
                        const formData = new FormData()
                        formData.append("studentProof", file)
                        const res = await fetch("/api/member/student-proof", {
                          method: "POST",
                          body: formData,
                        })
                        const data = await res.json()
                        if (!res.ok) {
                          toast.error(data.error ?? "Failed to update student proof")
                          return
                        }
                        toast.success("Student status proof updated")
                        await refresh()
                      }}
                    />
                  </div>
                )}

                {!profile.isLifetime && (
                  <Button className="w-full" asChild>
                    <Link href="/member/renew">
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Renew Membership
                    </Link>
                  </Button>
                )}

                {profile.hasPendingRenewal && (
                  <p className="text-center text-sm text-muted-foreground">
                    Renewal payment in progress
                    {profile.pendingRenewalId
                      ? ` (${profile.pendingRenewalId})`
                      : ""}
                  </p>
                )}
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
                      <Input
                        id="currentPassword"
                        type="password"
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
                      <Input
                        id="newPassword"
                        type="password"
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
                      <Input
                        id="confirmPassword"
                        type="password"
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
                      onClick={handleChangePassword}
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
              <Label htmlFor="edit-fullName">Full Name</Label>
              <Input
                id="edit-fullName"
                value={editForm.fullName}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, fullName: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-icPassport">IC/Passport Number</Label>
              <Input
                id="edit-icPassport"
                value={profile.icPassport}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-amber-600">
                This field cannot be modified
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-email">Email Address</Label>
              <Input
                id="edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, email: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-phone">Phone Number</Label>
              <Input
                id="edit-phone"
                value={editForm.phone}
                onChange={(e) =>
                  setEditForm((prev) => ({ ...prev, phone: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-dob">Date of Birth</Label>
              <Input
                id="edit-dob"
                type="date"
                value={editForm.dateOfBirth}
                onChange={(e) =>
                  setEditForm((prev) => ({
                    ...prev,
                    dateOfBirth: e.target.value,
                  }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-gender">Gender</Label>
              <Select
                value={editForm.gender}
                onValueChange={(value) =>
                  setEditForm((prev) => ({ ...prev, gender: value }))
                }
              >
                <SelectTrigger id="edit-gender">
                  <SelectValue placeholder="Select gender" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Male</SelectItem>
                  <SelectItem value="female">Female</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="border-t pt-4">
              <p className="mb-4 text-xs font-semibold tracking-wide text-muted-foreground">
                PROFESSIONAL DETAILS
              </p>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-occupation">Occupation</Label>
                  <Input
                    id="edit-occupation"
                    value={editForm.occupation}
                    onChange={(e) =>
                      setEditForm((prev) => ({
                        ...prev,
                        occupation: e.target.value,
                      }))
                    }
                  />
                </div>
                {profile?.membershipType !== "student" && (
                <OrganisationField
                  id="edit-company"
                  value={editForm.company}
                  onChange={(company) =>
                    setEditForm((prev) => ({ ...prev, company }))
                  }
                />
                )}
                {profile?.membershipType === "student" ? (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="edit-university">University</Label>
                      <Input
                        id="edit-university"
                        value={editForm.university}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            university: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-programme">Programme of Study</Label>
                      <Input
                        id="edit-programme"
                        value={editForm.programmeOfStudy}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            programmeOfStudy: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-field-of-study">
                        Relevant Field of Study
                      </Label>
                      <Input
                        id="edit-field-of-study"
                        value={editForm.fieldOfStudy}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            fieldOfStudy: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="edit-academic">
                        Academic Qualifications
                      </Label>
                      <Textarea
                        id="edit-academic"
                        rows={3}
                        value={editForm.academicQualifications}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            academicQualifications: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-professional">
                        Professional Background
                      </Label>
                      <Textarea
                        id="edit-professional"
                        rows={3}
                        value={editForm.professionalBackground}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            professionalBackground: e.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="edit-expertise">
                        Relevant Field of Expertise
                      </Label>
                      <Input
                        id="edit-expertise"
                        value={editForm.fieldOfExpertise}
                        onChange={(e) =>
                          setEditForm((prev) => ({
                            ...prev,
                            fieldOfExpertise: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveProfile} disabled={isSaving}>
              {isSaving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
