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

function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [isLoadingReset, setIsLoadingReset] = React.useState(true)
  const [resetError, setResetError] = React.useState("")
  const [account, setAccount] = React.useState<{
    fullName: string
    email: string
    memberId?: string | null
    accountType?: "admin" | "member"
  } | null>(null)
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [password, setPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")

  React.useEffect(() => {
    const loadReset = async () => {
      if (!token) {
        setResetError("Reset token is missing.")
        setIsLoadingReset(false)
        return
      }

      try {
        const res = await fetch(
          `/api/auth/reset-password?token=${encodeURIComponent(token)}`
        )
        const data = await res.json()
        if (!res.ok) {
          setResetError(data.error ?? "Unable to open this reset link.")
          return
        }
        setAccount(data)
      } catch {
        setResetError("Unable to open this reset link.")
      } finally {
        setIsLoadingReset(false)
      }
    }

    loadReset()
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
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Failed to reset password")
        return
      }

      toast.success("Password reset successfully")
      router.push(data.redirectUrl ?? "/login")
    } catch {
      toast.error("Failed to reset password")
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
                Reset Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingReset ? (
                <p className="py-8 text-center text-muted-foreground">
                  Checking reset link...
                </p>
              ) : resetError ? (
                <div className="space-y-4 text-center">
                  <p className="text-sm text-destructive">{resetError}</p>
                  <div className="flex flex-col gap-2">
                    <Button asChild>
                      <Link href="/forgot-password">Request a new link</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link href="/login">Go to Login</Link>
                    </Button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Choose a new password for{" "}
                    {account?.fullName ? account.fullName : "your account"}.
                  </p>
                  <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                    {account?.memberId ? (
                      <p>
                        <span className="text-muted-foreground">Member ID: </span>
                        {account.memberId}
                      </p>
                    ) : null}
                    <p>
                      <span className="text-muted-foreground">Email: </span>
                      {account?.email}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="password">New Password</Label>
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
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        placeholder="Confirm your password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                        onClick={() =>
                          setShowConfirmPassword((value) => !value)
                        }
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? (
                      "Saving..."
                    ) : (
                      <span className="flex items-center gap-2">
                        <KeyRound className="h-4 w-4" />
                        Reset Password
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

export default function ResetPasswordPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-muted-foreground">
          Loading reset link...
        </div>
      }
    >
      <ResetPasswordForm />
    </React.Suspense>
  )
}
