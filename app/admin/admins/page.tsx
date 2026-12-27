"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { SearchBar } from "@/components/search-bar"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Shield, UserPlus } from "lucide-react"
import { toast } from "sonner"

type AdminRecord = {
  id: string
  name: string
  email: string
  icPassport: string
  position: string
  mustSetPassword: boolean
  isSuperAdmin: boolean
  isActive: boolean
  roleLabel: string
}

const emptyForm = {
  name: "",
  email: "",
  icPassport: "",
  position: "",
}

export default function AdminAccountsPage() {
  const router = useRouter()
  const [admins, setAdmins] = React.useState<AdminRecord[]>([])
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [editingAdmin, setEditingAdmin] = React.useState<AdminRecord | null>(null)
  const [form, setForm] = React.useState(emptyForm)
  const [isSaving, setIsSaving] = React.useState(false)
  const [inviteResult, setInviteResult] = React.useState<{
    email: string
    inviteUrl: string
    emailSent: boolean
  } | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState({
    name: false,
    email: false,
    position: false,
  })

  const loadAdmins = React.useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true)
    try {
      const meRes = await fetch("/api/admin/me")
      if (meRes.status === 401) {
        router.replace("/login")
        return
      }
      const me = await meRes.json()
      if (!me.isSuperAdmin) {
        toast.error("Only the super admin can manage administrator accounts")
        router.replace("/admin/dashboard")
        return
      }

      const res = await fetch("/api/admin/admins")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load administrators")
      setAdmins(data.admins ?? [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to load administrators")
    } finally {
      setIsLoading(false)
    }
  }, [router])

  React.useEffect(() => {
    void loadAdmins()
  }, [loadAdmins])

  const filteredAdmins = admins.filter((admin) => {
    const query = searchTerm.trim().toLowerCase()
    if (!query) return true
    return [admin.name, admin.email, admin.icPassport, admin.position, admin.roleLabel]
      .join(" ")
      .toLowerCase()
      .includes(query)
  })

  const openCreate = () => {
    setEditingAdmin(null)
    setForm(emptyForm)
    setInviteResult(null)
    setFieldErrors({ name: false, email: false, position: false })
    setDialogOpen(true)
  }

  const openEdit = (admin: AdminRecord) => {
    setEditingAdmin(admin)
    setInviteResult(null)
    setFieldErrors({ name: false, email: false, position: false })
    setForm({
      name: admin.name,
      email: admin.email,
      icPassport: admin.icPassport,
      position: admin.position,
    })
    setDialogOpen(true)
  }

  const handleSave = async () => {
    const nextErrors = {
      name: !form.name.trim(),
      email: !form.email.trim(),
      position: !form.position.trim(),
    }
    setFieldErrors(nextErrors)
    if (nextErrors.name || nextErrors.email || nextErrors.position) {
      toast.error("Name, email, and position are required")
      return
    }

    const adminId = editingAdmin?.id
    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      icPassport: form.icPassport.trim(),
      position: form.position.trim(),
    }
    const previousAdmins = admins
    const tempId = `temp-${Date.now()}`

    if (adminId) {
      setAdmins((current) =>
        current.map((admin) =>
          admin.id === adminId
            ? {
                ...admin,
                name: payload.name,
                email: payload.email.toLowerCase(),
                icPassport: payload.icPassport,
                position: payload.position,
              }
            : admin
        )
      )
    } else {
      setAdmins((current) => [
        ...current,
        {
          id: tempId,
          name: payload.name,
          email: payload.email.toLowerCase(),
          icPassport: payload.icPassport,
          position: payload.position,
          mustSetPassword: true,
          isSuperAdmin: false,
          isActive: true,
          roleLabel: "Administrator",
        },
      ])
    }

    setDialogOpen(false)
    setInviteResult(null)
    setIsSaving(true)
    try {
      const res = await fetch(
        adminId ? `/api/admin/admins/${adminId}` : "/api/admin/admins",
        {
          method: adminId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      )
      const data = await res.json()
      if (!res.ok) {
        if (!adminId && data.admin) {
          setAdmins((current) =>
            current.map((admin) => (admin.id === tempId ? data.admin : admin))
          )
          toast.error(data.error ?? "Failed to send invitation email", {
            description: data.inviteUrl,
          })
          return
        }
        setAdmins(previousAdmins)
        throw new Error(data.error ?? "Failed to save administrator")
      }

      if (data.admin) {
        setAdmins((current) =>
          current.map((admin) =>
            admin.id === (adminId ?? tempId) ? data.admin : admin
          )
        )
      } else {
        await loadAdmins(true)
      }

      if (adminId) {
        toast.success("Administrator updated")
      } else {
        toast.success("Administrator created and invitation email sent")
      }
    } catch (error) {
      setAdmins(previousAdmins)
      toast.error(error instanceof Error ? error.message : "Failed to save administrator")
    } finally {
      setIsSaving(false)
    }
  }

  const handleToggleActive = async (admin: AdminRecord, isActive: boolean) => {
    setAdmins((current) =>
      current.map((item) =>
        item.id === admin.id ? { ...item, isActive } : item
      )
    )
    try {
      const res = await fetch(`/api/admin/admins/${admin.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update administrator status")
      toast.success(isActive ? "Administrator activated" : "Administrator deactivated")
    } catch (error) {
      setAdmins((current) =>
        current.map((item) =>
          item.id === admin.id ? { ...item, isActive: admin.isActive } : item
        )
      )
      toast.error(
        error instanceof Error ? error.message : "Failed to update administrator status"
      )
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Administrator Accounts</h1>
        </div>
        <Button onClick={openCreate}>
          <UserPlus className="mr-2 h-4 w-4" />
          Add Admin
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Admin Records
            </CardTitle>
            <SearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search by name, email, IC, or position"
              className="sm:w-[360px]"
            />
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-12 text-center text-muted-foreground">
              Loading administrators...
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Administrator</TableHead>
                  <TableHead>Position</TableHead>
                  <TableHead>Login Email</TableHead>
                  <TableHead>IC/Passport</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAdmins.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="py-12 text-center text-muted-foreground">
                      No administrator accounts found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAdmins.map((admin) => (
                    <TableRow key={admin.id}>
                      <TableCell className="font-medium">{admin.name}</TableCell>
                      <TableCell>{admin.position || "—"}</TableCell>
                      <TableCell>{admin.email}</TableCell>
                      <TableCell>{admin.icPassport || "—"}</TableCell>
                      <TableCell>
                        <Badge variant={admin.isSuperAdmin ? "default" : "outline"}>
                          {admin.roleLabel}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={admin.isActive}
                            disabled={admin.isSuperAdmin}
                            onCheckedChange={(checked) =>
                              void handleToggleActive(admin, checked)
                            }
                          />
                          <span className="text-sm">
                            {admin.mustSetPassword
                              ? "Pending password"
                              : admin.isActive
                                ? "Active"
                                : "Inactive"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openEdit(admin)}
                        >
                          Edit Credentials
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) setInviteResult(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {inviteResult
                ? "Invitation Ready"
                : editingAdmin
                  ? "Edit Administrator"
                  : "Add Administrator"}
            </DialogTitle>
            <DialogDescription>
              {inviteResult
                ? inviteResult.emailSent
                  ? "An invitation email was sent so the administrator can set their own password."
                  : "The administrator was created, but the invitation email could not be sent. Share the link below so they can set their password."
                : "Fields marked * are required."}
            </DialogDescription>
          </DialogHeader>
          {inviteResult ? (
            <div className="space-y-3 text-sm">
              <p>
                Invitation for <strong>{inviteResult.email}</strong>
              </p>
              <p className="break-all rounded-md border bg-muted/30 p-3">
                {inviteResult.inviteUrl}
              </p>
            </div>
          ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-name">
                Name <span className="text-destructive">*</span>
              </Label>
              <Input
                id="admin-name"
                value={form.name}
                required
                aria-required="true"
                aria-invalid={fieldErrors.name}
                className={fieldErrors.name ? "border-destructive" : undefined}
                onChange={(e) => {
                  setForm({ ...form, name: e.target.value })
                  if (fieldErrors.name) {
                    setFieldErrors((current) => ({ ...current, name: false }))
                  }
                }}
              />
              {fieldErrors.name ? (
                <p className="text-xs text-destructive">Name is required</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-position">
                Position <span className="text-destructive">*</span>
              </Label>
              <Input
                id="admin-position"
                value={form.position}
                required
                aria-required="true"
                aria-invalid={fieldErrors.position}
                className={fieldErrors.position ? "border-destructive" : undefined}
                onChange={(e) => {
                  setForm({ ...form, position: e.target.value })
                  if (fieldErrors.position) {
                    setFieldErrors((current) => ({ ...current, position: false }))
                  }
                }}
                placeholder="e.g. Secretary, Treasurer"
              />
              {fieldErrors.position ? (
                <p className="text-xs text-destructive">Position is required</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-email">
                Login Email <span className="text-destructive">*</span>
              </Label>
              <Input
                id="admin-email"
                type="email"
                value={form.email}
                required
                aria-required="true"
                aria-invalid={fieldErrors.email}
                className={fieldErrors.email ? "border-destructive" : undefined}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value })
                  if (fieldErrors.email) {
                    setFieldErrors((current) => ({ ...current, email: false }))
                  }
                }}
              />
              {fieldErrors.email ? (
                <p className="text-xs text-destructive">Login email is required</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-ic">IC/Passport Number</Label>
              <Input
                id="admin-ic"
                value={form.icPassport}
                onChange={(e) => setForm({ ...form, icPassport: e.target.value })}
                placeholder="Optional"
              />
            </div>
          </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {inviteResult ? "Close" : "Cancel"}
            </Button>
            {!inviteResult && (
              <Button onClick={() => void handleSave()} disabled={isSaving}>
                {isSaving ? "Saving..." : editingAdmin ? "Save" : "Create and Send Invitation"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
