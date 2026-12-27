"use client"

import * as React from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Mail } from "lucide-react"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { toast } from "sonner"

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = React.useState(false)
  const [submitted, setSubmitted] = React.useState(false)
  const [formData, setFormData] = React.useState({
    identifier: "",
    role: "",
  })
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  const validateForm = () => {
    const newErrors: Record<string, string> = {}

    if (!formData.role) {
      newErrors.role = "Please select a role"
    }

    if (!formData.identifier.trim()) {
      newErrors.identifier = "Member ID, IC/Passport Number, or email is required"
    } else if (
      !formData.identifier.includes("@") &&
      formData.identifier.trim().length < 4
    ) {
      newErrors.identifier =
        "Please enter a valid member ID, IC/Passport Number, or email"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!validateForm()) return

    setIsLoading(true)
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })
      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error ?? "Failed to send password reset email")
        return
      }

      setSubmitted(true)
      toast.success("Password reset email sent", {
        description: data.message,
      })
    } catch {
      toast.error("Failed to send password reset email")
    } finally {
      setIsLoading(false)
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
                Forgot Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              {submitted ? (
                <div className="space-y-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    If an account matches those details, a password reset email
                    has been sent. Open the link in that email to choose a new
                    password. The link expires in 1 hour.
                  </p>
                  <Button asChild className="w-full">
                    <Link href="/login">Back to Login</Link>
                  </Button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    Enter the same details you use to sign in. We will email a
                    reset link to the address on that account.
                  </p>
                  <div className="space-y-2">
                    <Label htmlFor="role">Account Type</Label>
                    <Select
                      value={formData.role}
                      onValueChange={(value) =>
                        setFormData({ ...formData, role: value })
                      }
                    >
                      <SelectTrigger
                        id="role"
                        className={errors.role ? "border-destructive" : ""}
                      >
                        <SelectValue placeholder="Select your role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="member">Member</SelectItem>
                        <SelectItem value="admin">Administrator</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.role && (
                      <p className="text-sm text-destructive">{errors.role}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="identifier">
                      Member ID, IC/Passport Number, or Email
                    </Label>
                    <Input
                      id="identifier"
                      type="text"
                      placeholder="Enter your member ID, IC, Passport Number, or email"
                      value={formData.identifier}
                      onChange={(event) =>
                        setFormData({
                          ...formData,
                          identifier: event.target.value,
                        })
                      }
                      className={errors.identifier ? "border-destructive" : ""}
                    />
                    {errors.identifier && (
                      <p className="text-sm text-destructive">
                        {errors.identifier}
                      </p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    size="lg"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      "Sending..."
                    ) : (
                      <span className="flex items-center gap-2">
                        <Mail className="h-4 w-4" />
                        Send Reset Email
                      </span>
                    )}
                  </Button>
                </form>
              )}

              {!submitted && (
                <div className="mt-6 text-center text-sm">
                  <Link href="/login" className="text-primary font-medium hover:underline">
                    Back to Login
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
