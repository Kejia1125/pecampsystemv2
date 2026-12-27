"use client"

import Link from "next/link"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { useMemberProfile } from "@/components/member-profile-provider"
import { AlertCircle } from "lucide-react"

export function MembershipAccessBanner() {
  const { profile, isLoading } = useMemberProfile()

  if (isLoading || !profile || profile.hasFullAccess) return null

  return (
    <Alert className="mb-6 border-amber-500/40 bg-amber-500/10">
      <AlertCircle className="h-4 w-4 text-amber-600" />
      <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <span>
          {profile.accessLimitedReason ??
            "Your membership has limited access. You can renew and view historical records."}
        </span>
        <div className="flex shrink-0 flex-wrap gap-2">
          {profile.canRenew ? (
            <Button asChild size="sm">
              <Link href="/member/renew">Renew membership</Link>
            </Button>
          ) : null}
          <Button asChild size="sm" variant="outline">
            <Link href="/member/payment">View payment history</Link>
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  )
}
