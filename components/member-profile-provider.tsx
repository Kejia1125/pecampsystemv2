"use client"

import * as React from "react"
import type { MemberProfile, MemberPaymentRecord } from "@/lib/member-profile"

type MemberProfileContextValue = {
  profile: MemberProfile | null
  payments: MemberPaymentRecord[]
  isLoading: boolean
  error: string | null
  refresh: () => Promise<void>
}

const MemberProfileContext = React.createContext<MemberProfileContextValue | null>(null)

export function MemberProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = React.useState<MemberProfile | null>(null)
  const [payments, setPayments] = React.useState<MemberPaymentRecord[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const profileRef = React.useRef<MemberProfile | null>(null)
  profileRef.current = profile

  const refresh = React.useCallback(async () => {
    setIsLoading((current) => current || !profileRef.current)
    setError(null)
    try {
      const [profileRes, paymentsRes] = await Promise.all([
        fetch("/api/member/me", { cache: "no-store" }),
        fetch("/api/member/payments", { cache: "no-store" }),
      ])

      const profileData = await profileRes.json()
      const paymentsData = await paymentsRes.json()

      if (!profileRes.ok) {
        throw new Error(profileData.error ?? "Failed to load profile")
      }

      setProfile(profileData)
      setPayments(paymentsRes.ok ? paymentsData : [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load member data")
      setProfile(null)
      setPayments([])
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <MemberProfileContext.Provider
      value={{ profile, payments, isLoading, error, refresh }}
    >
      {children}
    </MemberProfileContext.Provider>
  )
}

export function useMemberProfile() {
  const context = React.useContext(MemberProfileContext)
  if (!context) {
    throw new Error("useMemberProfile must be used within MemberProfileProvider")
  }
  return context
}
