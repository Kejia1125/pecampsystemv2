"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Eye, EyeOff, KeyRound } from "lucide-react"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { toast } from "sonner"
import {
  getPasswordPolicyError,
  PASSWORD_POLICY_HINT,
} from "@/lib/password-policy"

function SetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [isLoadingInvite, setIsLoadingInvite] = React.useState(true)
  const [inviteError, setInviteError] = React.useState("")
  const [invite, setInvite] = React.useState<{
    fullName: string
    email: string
    icPassport: string
    memberId?: string | null
    accountType?: "admin" | "member"
    position?: string
  } | null>(null)
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [password, setPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")

  React.useEffect(() => {
    const loadInvite = async () => {
      if (!token) {
        setInviteError("Invitation token is missing.")
        setIsLoadingInvite(false)
        return
      }

      try {
        const res = await fetch(`/api/auth/invite?token=${encodeURIComponent(token)}`)
        const data = await res.json()
        if (!res.ok) {
          setInviteError(data.error ?? "Unable to open this invitation.")
          return
        }
        setInvite(data)
      } catch {
        setInviteError("Unable to open this invitation.")
      } finally {
        setIsLoadingInvite(false)
      }
    }

    loadInvite()
  }, [token])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()

    const passwordError = getPasswordPolicyError(password)
    if (passwordError) {
      toast.error(passwordError)
      return
    }
    if (password !== confirmPassword) {
      toast.error("Passwords do not match")
      return
    }

    setIsSubmitting(true)
    try {
      const res = await fetch("/api/auth/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Failed to set password")
        return
      }

      toast.success("Password set successfully")
      router.push(
        data.redirectUrl ??
          (invite?.accountType === "admin" ? "/admin/dashboard" : "/member/dashboard")
      )
    } catch {
      toast.error("Failed to set password")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center bg-[#f8f9fa] p-4 py-12 dark:bg-muted/40">
        <div className="w-full max-w-md">
          <Card className="border-border/50 shadow-lg">
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-2xl font-bold text-center">
                Set Your Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingInvite ? (
                <p className="py-8 text-center text-muted-foreground">
                  Loading invitation...
                </p>
              ) : inviteError ? (
                <div className="space-y-4 text-center">
                  <p className="text-sm text-destructive">{inviteError}</p>
                  <Button asChild variant="outline">
                    <Link href="/login">Go to Login</Link>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Welcome{invite?.fullName ? `, ${invite.fullName}` : ""}. Set a
                    password before entering the{" "}
                    {invite?.accountType === "admin" ? "admin portal" : "member portal"}.
                  </p>
                  <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                    {invite?.accountType === "admin" ? (
                      <p>
                        <span className="text-muted-foreground">Position: </span>
                        {invite?.position || "Administrator"}
                      </p>
                    ) : (
                      <>
                        {invite?.memberId ? (
                          <p>
                            <span className="text-muted-foreground">Member ID: </span>
                            {invite.memberId}
                          </p>
                        ) : null}
                        <p>
                          <span className="text-muted-foreground">IC/Passport: </span>
                          {invite?.icPassport}
                        </p>
                      </>
                    )}
                    <p>
                      <span className="text-muted-foreground">Email: </span>
                      {invite?.email}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Enter a new password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowPassword((value) => !value)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">{PASSWORD_POLICY_HINT}</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder="Confirm your password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() => setShowConfirmPassword((value) => !value)}
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
                    {isSubmitting ? (
                      "Saving..."
                    ) : (
                      <span className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4" />
                        Set Password and Continue
                      </span>
                    )}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}

export default function InviteSetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-muted-foreground">
          Loading invitation...
        </div>
      }
    >
      <SetPasswordForm />
    </React.Suspense>
  )
}
