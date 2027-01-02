"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Mail } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { LoadingState } from "@/components/loading-state"
import { useMemberProfile } from "@/components/member-profile-provider"

type PublicMemberProfile = {
  id: string
  fullName: string
  membershipLabel: string
  company: string
  occupation: string
  memberId: string | null
}

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export default function MemberPublicProfilePage() {
  const params = useParams<{ memberId: string }>()
  const { profile } = useMemberProfile()
  const [member, setMember] = useState<PublicMemberProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`/api/member/members/${encodeURIComponent(params.memberId)}`)
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load member")
        setMember(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load member")
      } finally {
        setIsLoading(false)
      }
    }
    void load()
  }, [params.memberId])

  if (isLoading) return <LoadingState message="Loading member profile..." />

  if (!member) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">{error ?? "Member not found"}</p>
        <Button variant="outline" asChild>
          <Link href="/member/forums">Back to forums</Link>
        </Button>
      </div>
    )
  }

  const isSelf = profile?.icPassport === member.id

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Member profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-16 w-16">
              <AvatarFallback>{getInitials(member.fullName)}</AvatarFallback>
            </Avatar>
            <div>
              <p className="text-xl font-semibold">{member.fullName}</p>
              <p className="text-sm text-muted-foreground">{member.membershipLabel}</p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Organisation</p>
              <p className="mt-1 font-medium">{member.company || "—"}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Occupation</p>
              <p className="mt-1 font-medium">{member.occupation || "—"}</p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-sm text-muted-foreground">Member ID</p>
              <p className="mt-1 font-medium">{member.memberId || "—"}</p>
            </div>
          </div>
          {isSelf ? (
            <Button asChild>
              <Link href="/member/profile">Open my profile</Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href={`/member/messages?to=${encodeURIComponent(member.id)}`}>
                <Mail className="mr-2 h-4 w-4" />
                Message {member.fullName}
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
