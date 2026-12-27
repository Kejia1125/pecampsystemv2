"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
import { Eye, EyeOff, LogIn } from "lucide-react"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"
import { toast } from "sonner"

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = React.useState(false)
  const [isLoading, setIsLoading] = React.useState(false)
  const [formData, setFormData] = React.useState({
    icPassport: "",
    password: "",
    role: "",
  })
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [idleNotice, setIdleNotice] = React.useState(false)

  React.useEffect(() => {
    if (new URLSearchParams(window.location.search).get("reason") === "idle") {
      setIdleNotice(true)
      toast.warning("Your session ended after 30 minutes of inactivity. Please sign in again.")
    }
  }, [])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.icPassport) {
      newErrors.icPassport = "Member ID, IC/Passport Number, or email is required"
    } else if (
      !formData.icPassport.includes("@") &&
      formData.icPassport.trim().length < 4
    ) {
      newErrors.icPassport = "Please enter a valid member ID, IC/Passport Number, or email"
    }
    
    if (!formData.password) {
      newErrors.password = "Password is required"
    } else if (formData.password.length < 6) {
      newErrors.password = "Password must be at least 6 characters"
    }
    
    if (!formData.role) {
      newErrors.role = "Please select a role"
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) return
    
    setIsLoading(true)
    
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      })
      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error ?? "Login failed")
        if (data.redirectUrl) {
          router.push(data.redirectUrl)
        }
        return
      }

      toast.success("Login successful!", {
        description: "Welcome back!",
      })

      router.push(data.redirectUrl)
    } catch {
      toast.error("Login failed. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#212529] dark:bg-background dark:text-foreground">
      <SiteHeader />

      <main className="flex flex-1 items-center justify-center bg-[#f8f9fa] p-4 py-12 dark:bg-muted/40">
        <div className="w-full max-w-md">

          {/* Login Card */}
          <Card className="border-border/50 shadow-lg">
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-2xl font-bold text-center">Welcome Back</CardTitle>
            </CardHeader>
            <CardContent>
              {idleNotice ? (
                <p className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700">
                  Your session ended after 30 minutes of inactivity. Please sign in again.
                </p>
              ) : null}
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Role Selection */}
                <div className="space-y-2">
                  <Label htmlFor="role">Login As</Label>
                  <Select
                    value={formData.role}
                    onValueChange={(value) => setFormData({ ...formData, role: value })}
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

                {/* IC/Passport Number */}
                <div className="space-y-2">
                  <Label htmlFor="icPassport">Member ID, IC/Passport Number, or Email</Label>
                  <Input
                    id="icPassport"
                    type="text"
                    placeholder="Enter your member ID, IC, Passport Number, or email"
                    value={formData.icPassport}
                    onChange={(e) => setFormData({ ...formData, icPassport: e.target.value })}
                    className={errors.icPassport ? "border-destructive" : ""}
                  />
                  {errors.icPassport && (
                    <p className="text-sm text-destructive">{errors.icPassport}</p>
                  )}
                </div>

                {/* Password */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Password</Label>
                    <Link
                      href="/forgot-password"
                      className="text-sm text-primary hover:underline"
                    >
                      Forgot password?
                    </Link>
                  </div>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className={errors.password ? "border-destructive pr-10" : "pr-10"}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                  {errors.password && (
                    <p className="text-sm text-destructive">{errors.password}</p>
                  )}
                </div>

                {/* Submit Button */}
                <Button 
                  type="submit" 
                  className="w-full" 
                  size="lg"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Signing in...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <LogIn className="h-4 w-4" />
                      Sign In
                    </span>
                  )}
                </Button>
              </form>

              {/* Register Link */}
              <div className="mt-6 text-center text-sm">
                <span className="text-muted-foreground">{"Don't have an account? "}</span>
                <Link href="/register" className="text-primary font-medium hover:underline">
                  Register as Member
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Footer */}
      <SiteFooter />
    </div>
  )
}
