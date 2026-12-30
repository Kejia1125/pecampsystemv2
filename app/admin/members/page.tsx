"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { SearchBar } from "@/components/search-bar"
import { matchesMemberSearch } from "@/lib/member-search"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import {
  Eye,
  Pencil,
  CheckCircle,
  XCircle,
  Clock,
  Award,
  UserPlus,
  UserCheck,
  UserX,
  FileText,
  Users,
  Filter,
  MoreHorizontal,
  Building2,
  Trash2,
  type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { OrganisationField } from "@/components/organisation-field"
import {
  AdminMemberEngagement,
  MemberActivityList,
} from "@/components/admin-member-engagement"
import {
  ALL_MEMBERSHIP_OPTIONS,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import type { MemberEngagementRecord } from "@/lib/member-engagement-types"
import { formatDisplayDate } from "@/lib/member-profile"
import { AdminCertificatesPageContent } from "@/app/admin/certificates/page"

type MemberRecord = {
  id: string
  applicationId: string
  memberId?: string | null
  name: string
  email: string
  phone: string
  icPassport: string
  membershipType: string
  membershipLabel: string
  status: "pending" | "approved" | "rejected"
  paymentStatus: string
  paymentStatusLabel: string
  applicationDate: string
  approvalDate?: string
  adminRemarks?: string
  paymentAmount: number
  paymentRemarks?: string
  dateOfBirth: string
  gender: string
  occupation: string
  company: string
  university?: string
  programmeOfStudy?: string
  fieldOfStudy?: string
  academicQualifications?: string
  professionalBackground?: string
  fieldOfExpertise?: string
  memberSince?: string | null
  memberSinceYear?: number | null
  consecutiveMembershipYears?: number
  memberActive: boolean
  accountActive: boolean
  memberStatus: "active" | "inactive" | "expired" | "pending" | "suspended"
  isLifetime: boolean
  expiryDate: string | null
  certificateIssued: boolean
  certificateNumber: string | null
  certificateIssueDate?: string | null
  studentProof?: { originalName: string; viewUrl: string; mimeType?: string } | null
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 3) {
    return parts
      .slice(0, 3)
      .map((p) => p[0] ?? "")
      .join("")
      .toUpperCase()
  }
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

function StatCard({
  title,
  value,
  icon: Icon,
  iconClassName,
}: {
  title: string
  value: number | string
  icon: LucideIcon
  iconClassName: string
}) {
  return (
    <Card className="h-full shadow-sm">
      <CardContent className="flex h-full min-h-[132px] p-6">
        <div className="flex w-full items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <p className="min-h-10 text-sm font-medium leading-5 text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold tracking-tight">{value}</p>
          </div>
          <div className={cn("rounded-lg p-3", iconClassName)}>
            <Icon className="h-6 w-6" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

const tabTriggerClass =
  "h-auto w-auto flex-none rounded-full border-0 bg-transparent px-4 py-2 font-medium text-muted-foreground shadow-none transition-colors data-[state=active]:border-transparent data-[state=active]:bg-[#E8ECF0] data-[state=active]:font-semibold data-[state=active]:text-foreground data-[state=active]:shadow-none"

const membershipBadgeClass =
  "rounded-full border-0 bg-amber-50 font-normal text-amber-950 hover:bg-amber-50"

const paymentStatusBadgeClass =
  "rounded-full border-0 bg-secondary font-normal text-secondary-foreground hover:bg-secondary"

const pendingCountBadgeClass =
  "inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-[11px] font-semibold leading-none text-secondary-foreground"

const primaryActionBtnClass = "bg-primary text-primary-foreground hover:bg-primary/90"

const emptyEditForm = () => ({
  fullName: "",
  email: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  occupation: "",
  company: "",
  membershipType: "ordinary" as RegistrationMembershipType,
  university: "",
  programmeOfStudy: "",
  fieldOfStudy: "",
  academicQualifications: "",
  professionalBackground: "",
  fieldOfExpertise: "",
  adminRemarks: "",
})

function toDateInputValue(dateString: string) {
  if (!dateString) return ""
  const d = new Date(dateString)
  if (Number.isNaN(d.getTime())) return dateString.slice(0, 10)
  return d.toISOString().slice(0, 10)
}

function resolveTabFromParam(tab: string | null) {
  if (tab === "pending") return "pending"
  if (tab === "organisations") return "organisations"
  if (tab === "engagement") return "engagement"
  if (tab === "certificates") return "certificates"
  if (tab === "all" || tab === "all-members") return "all-members"
  return "all-members"
}

function AdminMembersPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [members, setMembers] = React.useState<MemberRecord[]>([])
  const [searchTerm, setSearchTerm] = React.useState(
    () => searchParams.get("q") ?? ""
  )
  const [statusFilter, setStatusFilter] = React.useState("all")
  const [membershipFilter, setMembershipFilter] = React.useState("all")
  const [activeTab, setActiveTab] = React.useState(() =>
    resolveTabFromParam(searchParams.get("tab"))
  )
  const [selectedMember, setSelectedMember] = React.useState<MemberRecord | null>(null)
  const [detailsOpen, setDetailsOpen] = React.useState(false)
  const [memberEngagement, setMemberEngagement] =
    React.useState<MemberEngagementRecord | null>(null)
  const [engagementLoading, setEngagementLoading] = React.useState(false)
  const [paymentHistory, setPaymentHistory] = React.useState<
    {
      id: string
      paymentType: "registration" | "renewal"
      membershipLabel: string
      amount: number
      paymentStatusLabel: string
      submittedDate: string
      paymentVerifiedDate?: string | null
    }[]
  >([])
  const [paymentHistoryLoading, setPaymentHistoryLoading] = React.useState(false)
  const [pendingRenewals, setPendingRenewals] = React.useState<
    {
      id: string
      memberName: string
      email: string
      membershipLabel: string
      amount: number
      applicationDate: string
    }[]
  >([])
  const [editOpen, setEditOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState(emptyEditForm)
  const [isSavingMember, setIsSavingMember] = React.useState(false)
  const [actionOpen, setActionOpen] = React.useState(false)
  const [actionType, setActionType] = React.useState<"approve" | "reject">("approve")
  const [adminRemarks, setAdminRemarks] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  const [addFellowOpen, setAddFellowOpen] = React.useState(false)
  const [isAddingFellow, setIsAddingFellow] = React.useState(false)
  const [inviteResult, setInviteResult] = React.useState<{
    email: string
    inviteUrl: string
  } | null>(null)
  const [fellowForm, setFellowForm] = React.useState({
    fullName: "",
    icPassport: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    occupation: "",
    company: "",
    academicQualifications: "",
    professionalBackground: "",
    fieldOfExpertise: "",
  })
  const [organisations, setOrganisations] = React.useState<string[]>([])
  const [pendingOrganisationReviews, setPendingOrganisationReviews] = React.useState<
    {
      id: string
      submittedName: string
      memberName: string
      memberIc: string
      applicationId: string
      source: string
    }[]
  >([])
  const [standardisedNames, setStandardisedNames] = React.useState<
    Record<string, string>
  >({})
  const [newOrganisationName, setNewOrganisationName] = React.useState("")
  const [reviewingOrganisationId, setReviewingOrganisationId] = React.useState<
    string | null
  >(null)
  const [organisationToRemove, setOrganisationToRemove] = React.useState<
    string | null
  >(null)
  const [isRemovingOrganisation, setIsRemovingOrganisation] = React.useState(false)

  const loadMembers = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/applications")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load members")
      setMembers(data)
      const paymentsRes = await fetch("/api/admin/payments")
      const paymentsData = await paymentsRes.json()
      if (paymentsRes.ok && Array.isArray(paymentsData)) {
        setPendingRenewals(
          paymentsData.filter(
            (payment: { paymentType: string; paymentStatus: string }) =>
              payment.paymentType === "renewal" &&
              payment.paymentStatus === "pending_verification"
          )
        )
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load members")
    } finally {
      setIsLoading(false)
    }
  }, [])

  const loadOrganisations = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/organisations")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load organisations")
      setOrganisations(data.organisations ?? [])
      setPendingOrganisationReviews(data.pendingReviews ?? [])
      setStandardisedNames((current) => {
        const next = { ...current }
        for (const review of data.pendingReviews ?? []) {
          if (!next[review.id]) next[review.id] = review.submittedName
        }
        return next
      })
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load organisations"
      )
    }
  }, [])

  React.useEffect(() => {
    loadMembers()
    loadOrganisations()
  }, [loadMembers, loadOrganisations])

  React.useEffect(() => {
    setActiveTab(resolveTabFromParam(searchParams.get("tab")))
    const query = searchParams.get("q")
    if (query !== null) setSearchTerm(query)
  }, [searchParams])

  const approvedMembers = members.filter((m) => m.status === "approved")
  const listedMembers = approvedMembers
  const activeMembers = approvedMembers.filter((m) => m.memberActive)
  const inactiveMembers = approvedMembers.filter((m) => !m.memberActive)
  const pendingPaymentVerification = members.filter(
    (m) => m.status === "pending" && m.paymentStatus === "pending_verification"
  )
  const pendingApproval = members.filter(
    (m) => m.status === "pending" && m.paymentStatus === "verified"
  )
  const totalPendingCount =
    pendingPaymentVerification.length +
    pendingApproval.length +
    pendingRenewals.length
  const activeTypeBreakdown = ALL_MEMBERSHIP_OPTIONS.map((option) => ({
    label: option.label.replace(" Membership", "").replace(" (Annual)", ""),
    count: activeMembers.filter((member) => member.membershipType === option.value)
      .length,
  }))
  const certificateMembers = approvedMembers.filter((m) => m.certificateIssued)

  const memberMatchesSearch = (member: MemberRecord) =>
    matchesMemberSearch(searchTerm, {
      name: member.name,
      icPassport: member.icPassport,
      memberId: member.memberId,
      applicationId: member.applicationId,
      certificateNumber: member.certificateNumber,
      institution: member.company,
    })

  const filteredAllMembers = listedMembers
    .filter((member) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && member.memberActive) ||
        (statusFilter === "expired" &&
          member.accountActive !== false &&
          !member.memberActive) ||
        (statusFilter === "inactive" && member.accountActive === false)

      const matchesMembership =
        membershipFilter === "all" || member.membershipType === membershipFilter

      return memberMatchesSearch(member) && matchesStatus && matchesMembership
    })
    .sort(
      (a, b) =>
        new Date(b.applicationDate).getTime() - new Date(a.applicationDate).getTime()
    )

  const filteredPendingPayment = pendingPaymentVerification.filter(memberMatchesSearch)
  const filteredPendingApproval = pendingApproval.filter(memberMatchesSearch)

  React.useEffect(() => {
    if (!detailsOpen || !selectedMember || selectedMember.status !== "approved") {
      setMemberEngagement(null)
      return
    }

    let cancelled = false
    setEngagementLoading(true)
    fetch(`/api/admin/engagement?ic=${encodeURIComponent(selectedMember.icPassport)}`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load engagement records")
        if (!cancelled) setMemberEngagement(data)
      })
      .catch((err) => {
        if (!cancelled) {
          setMemberEngagement(null)
          toast.error(
            err instanceof Error ? err.message : "Failed to load engagement records"
          )
        }
      })
      .finally(() => {
        if (!cancelled) setEngagementLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [detailsOpen, selectedMember])

  React.useEffect(() => {
    if (!detailsOpen || !selectedMember) {
      setPaymentHistory([])
      return
    }

    let cancelled = false
    setPaymentHistoryLoading(true)
    fetch(`/api/admin/members/${selectedMember.id}/payments`)
      .then(async (res) => {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error ?? "Failed to load payment history")
        if (!cancelled) setPaymentHistory(Array.isArray(data) ? data : [])
      })
      .catch((err) => {
        if (!cancelled) {
          setPaymentHistory([])
          toast.error(
            err instanceof Error ? err.message : "Failed to load payment history"
          )
        }
      })
      .finally(() => {
        if (!cancelled) setPaymentHistoryLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [detailsOpen, selectedMember])

  const formatExpiry = (member: MemberRecord) => {
    if (member.membershipType === "fellowship") return "No expiry"
    if (member.isLifetime) return "Lifetime"
    if (!member.expiryDate) return "—"
    return formatDisplayDate(member.expiryDate)
  }

  const resetFellowForm = () => {
    setFellowForm({
      fullName: "",
      icPassport: "",
      email: "",
      phone: "",
      dateOfBirth: "",
      gender: "",
      occupation: "",
      company: "",
      academicQualifications: "",
      professionalBackground: "",
      fieldOfExpertise: "",
    })
  }

  const handleAddFellow = async () => {
    const requiredFields = Object.entries(fellowForm)
    const missing = requiredFields.find(([, value]) => !value.trim())
    if (missing) {
      toast.error("Please complete all fellow member details")
      return
    }

    const payload = {
      ...fellowForm,
      membershipType: "fellowship" as const,
    }
    setAddFellowOpen(false)
    setInviteResult(null)
    resetFellowForm()
    setIsAddingFellow(true)
    try {
      const res = await fetch("/api/admin/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        if (data.inviteUrl && data.email) {
          await loadMembers()
          await loadOrganisations()
          toast.error(data.error ?? "Failed to send invitation email", {
            description: data.inviteUrl,
          })
          return
        }
        throw new Error(data.error ?? "Failed to add fellow")
      }

      toast.success("Fellow added and invitation email sent", {
        description: data.inviteUrl,
      })
      await loadMembers()
      await loadOrganisations()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add fellow")
    } finally {
      setIsAddingFellow(false)
    }
  }

  const openAction = (member: MemberRecord, action: "approve" | "reject") => {
    setSelectedMember(member)
    setActionType(action)
    setAdminRemarks("")
    setActionOpen(true)
  }

  const openEditMember = (member: MemberRecord) => {
    setSelectedMember(member)
    setEditForm({
      fullName: member.name,
      email: member.email,
      phone: member.phone,
      dateOfBirth: toDateInputValue(member.dateOfBirth),
      gender: member.gender.trim().toLowerCase(),
      occupation: member.occupation,
      company: member.company,
      membershipType: member.membershipType as RegistrationMembershipType,
      university: member.university ?? "",
      programmeOfStudy: member.programmeOfStudy ?? "",
      fieldOfStudy: member.fieldOfStudy ?? "",
      academicQualifications: member.academicQualifications ?? "",
      professionalBackground: member.professionalBackground ?? "",
      fieldOfExpertise: member.fieldOfExpertise ?? "",
      adminRemarks: member.adminRemarks ?? "",
    })
    setDetailsOpen(false)
    setEditOpen(true)
  }

  const handleSaveMember = async () => {
    if (!selectedMember) return
    if (
      !editForm.fullName.trim() ||
      !editForm.email.trim() ||
      !editForm.phone.trim() ||
      !editForm.dateOfBirth.trim() ||
      !editForm.gender.trim() ||
      !editForm.occupation.trim() ||
      (editForm.membershipType === "student"
        ? !editForm.university.trim()
        : !editForm.company.trim())
    ) {
      toast.error("Please fill in all required member fields")
      return
    }
    if (editForm.membershipType === "student") {
      const startedStudentDetails =
        editForm.university.trim() ||
        editForm.programmeOfStudy.trim() ||
        editForm.fieldOfStudy.trim()
      if (
        startedStudentDetails &&
        (!editForm.university.trim() ||
          !editForm.programmeOfStudy.trim() ||
          !editForm.fieldOfStudy.trim())
      ) {
        toast.error("Please complete the student academic details")
        return
      }
    } else {
      const startedProfessionalDetails =
        editForm.academicQualifications.trim() ||
        editForm.professionalBackground.trim() ||
        editForm.fieldOfExpertise.trim()
      if (
        startedProfessionalDetails &&
        (!editForm.academicQualifications.trim() ||
          !editForm.professionalBackground.trim() ||
          !editForm.fieldOfExpertise.trim())
      ) {
        toast.error("Please complete the academic and professional details")
        return
      }
    }

    const memberId = selectedMember.id
    const payload = {
      fullName: editForm.fullName.trim(),
      email: editForm.email.trim(),
      phone: editForm.phone.trim(),
      dateOfBirth: editForm.dateOfBirth,
      gender: editForm.gender,
      occupation: editForm.occupation.trim(),
      company:
        editForm.membershipType === "student"
          ? editForm.university.trim()
          : editForm.company.trim(),
      membershipType: editForm.membershipType,
      university: editForm.university.trim(),
      programmeOfStudy: editForm.programmeOfStudy.trim(),
      fieldOfStudy: editForm.fieldOfStudy.trim(),
      academicQualifications: editForm.academicQualifications.trim(),
      professionalBackground: editForm.professionalBackground.trim(),
      fieldOfExpertise: editForm.fieldOfExpertise.trim(),
      adminRemarks: editForm.adminRemarks.trim(),
    }
    const previousMembers = members
    setMembers((current) =>
      current.map((member) =>
        member.id === memberId
          ? {
              ...member,
              name: payload.fullName,
              email: payload.email,
              phone: payload.phone,
              dateOfBirth: payload.dateOfBirth,
              gender: payload.gender,
              occupation: payload.occupation,
              company: payload.company,
              university: payload.university,
              programmeOfStudy: payload.programmeOfStudy,
              fieldOfStudy: payload.fieldOfStudy,
              academicQualifications: payload.academicQualifications,
              professionalBackground: payload.professionalBackground,
              fieldOfExpertise: payload.fieldOfExpertise,
              membershipType: payload.membershipType,
              membershipLabel:
                ALL_MEMBERSHIP_OPTIONS.find(
                  (option) => option.value === payload.membershipType
                )?.label ?? member.membershipLabel,
              adminRemarks: payload.adminRemarks,
            }
          : member
      )
    )
    setEditOpen(false)
    setIsSavingMember(true)
    try {
      const res = await fetch(`/api/admin/members/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update member")

      toast.success("Member information updated")
      await loadMembers()
      await loadOrganisations()
    } catch (err) {
      setMembers(previousMembers)
      toast.error(err instanceof Error ? err.message : "Failed to update member")
    } finally {
      setIsSavingMember(false)
    }
  }

  const handleAccountActiveToggle = async (member: MemberRecord) => {
    const nextActive = member.accountActive === false
    const previousMembers = members
    setMembers((current) =>
      current.map((record) =>
        record.id === member.id
          ? {
              ...record,
              accountActive: nextActive,
              memberActive: nextActive && record.memberStatus !== "expired",
              memberStatus: nextActive ? "active" : "inactive",
            }
          : record
      )
    )
    toast.success(
      nextActive
        ? `${member.name} can use full membership access again`
        : `${member.name} now has limited membership access`
    )
    try {
      const res = await fetch(`/api/admin/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountActive: nextActive }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to update membership status")

      await loadMembers()
    } catch (err) {
      setMembers(previousMembers)
      toast.error(err instanceof Error ? err.message : "Failed to update membership status")
    }
  }

  const handleApprovalAction = async () => {
    if (!selectedMember) return
    if (actionType === "reject" && !adminRemarks.trim()) {
      toast.error("Admin remarks are required when rejecting")
      return
    }

    const memberId = selectedMember.id
    const action = actionType
    const remarks = adminRemarks.trim()
    const previousMembers = members
    const reviewedAt = new Date().toISOString()
    setMembers((current) =>
      current.map((member) =>
        member.id === memberId
          ? {
              ...member,
              status: action === "approve" ? "approved" : "rejected",
              approvalDate: reviewedAt,
              adminRemarks: remarks,
              accountActive: action === "approve",
              memberActive: action === "approve",
              memberStatus: action === "approve" ? "active" : "pending",
            }
          : member
      )
    )
    toast.success(
      action === "approve"
        ? "Member application approved"
        : "Member application rejected"
    )
    setActionOpen(false)
    setSelectedMember(null)
    try {
      const res = await fetch(`/api/admin/applications/${memberId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          adminRemarks: remarks,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Action failed")

      await loadMembers()
    } catch (err) {
      setMembers(previousMembers)
      toast.error(err instanceof Error ? err.message : "Action failed")
    }
  }

  const handleReviewOrganisation = async (reviewId: string) => {
    const standardizedName = (standardisedNames[reviewId] ?? "").trim()
    if (!standardizedName) {
      toast.error("Enter the standardised organisation name")
      return
    }

    const previousReviews = pendingOrganisationReviews
    const previousOrganisations = organisations
    setPendingOrganisationReviews((current) =>
      current.filter((review) => review.id !== reviewId)
    )
    setOrganisations((current) =>
      current.includes(standardizedName) ? current : [...current, standardizedName].sort()
    )
    toast.success("Organisation added to the list")
    setReviewingOrganisationId(reviewId)
    try {
      const res = await fetch(`/api/admin/organisations/${reviewId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ standardizedName }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to review organisation")

      await Promise.all([loadOrganisations(), loadMembers()])
    } catch (err) {
      setPendingOrganisationReviews(previousReviews)
      setOrganisations(previousOrganisations)
      toast.error(
        err instanceof Error ? err.message : "Failed to review organisation"
      )
    } finally {
      setReviewingOrganisationId(null)
    }
  }

  const handleAddOrganisation = async () => {
    if (!newOrganisationName.trim()) {
      toast.error("Organisation name is required")
      return
    }

    try {
      const res = await fetch("/api/admin/organisations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newOrganisationName }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to add organisation")

      toast.success("Organisation added to the list")
      setNewOrganisationName("")
      await loadOrganisations()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add organisation")
    }
  }

  const handleRemoveOrganisation = async () => {
    if (!organisationToRemove) return

    const name = organisationToRemove
    const previousOrganisations = organisations
    setOrganisations((current) => current.filter((organisation) => organisation !== name))
    toast.success("Organisation removed from the list")
    setOrganisationToRemove(null)
    setIsRemovingOrganisation(true)
    try {
      const res = await fetch("/api/admin/organisations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to remove organisation")

      await loadOrganisations()
    } catch (err) {
      setOrganisations(previousOrganisations)
      toast.error(
        err instanceof Error ? err.message : "Failed to remove organisation"
      )
    } finally {
      setIsRemovingOrganisation(false)
    }
  }

  const getMembershipStatusBadge = (member: MemberRecord) => {
    if (member.status === "pending") {
      return (
        <Badge className="rounded-full border-0 bg-amber-500/15 font-normal text-amber-700 hover:bg-amber-500/15">
          Pending
        </Badge>
      )
    }
    if (member.accountActive === false) {
      return (
        <Badge className="rounded-full border-0 bg-muted font-normal text-muted-foreground hover:bg-muted">
          Inactive
        </Badge>
      )
    }
    if (member.memberActive) {
      return (
        <Badge className="rounded-full border-0 bg-primary/15 font-normal text-primary hover:bg-primary/15">
          Active
        </Badge>
      )
    }
    return (
      <Badge className="rounded-full border-0 bg-amber-500/15 font-normal text-amber-700 hover:bg-amber-500/15">
        Expired
      </Badge>
    )
  }

  const getApprovalBadge = (status: MemberRecord["status"]) => {
    switch (status) {
      case "approved":
        return (
          <Badge
            variant="outline"
            className="border-primary/20 bg-primary/10 text-primary"
          >
            <CheckCircle className="mr-1 h-3 w-3" />
            Approved
          </Badge>
        )
      case "rejected":
        return (
          <Badge
            variant="outline"
            className="bg-red-500/10 text-red-600 border-red-500/20"
          >
            <XCircle className="mr-1 h-3 w-3" />
            Rejected
          </Badge>
        )
      default:
        return (
          <Badge
            variant="outline"
            className="border-warning/30 bg-warning/15 text-warning"
          >
            <Clock className="mr-1 h-3 w-3" />
            Pending
          </Badge>
        )
    }
  }

  const getPaymentBadge = (member: MemberRecord) => {
    switch (member.paymentStatus) {
      case "verified":
        return (
          <Badge
            variant="outline"
            className="border-primary/20 bg-primary/10 text-primary"
          >
            {member.paymentStatusLabel}
          </Badge>
        )
      case "rejected":
        return (
          <Badge
            variant="outline"
            className="bg-red-500/10 text-red-600 border-red-500/20"
          >
            {member.paymentStatusLabel}
          </Badge>
        )
      default:
        return (
          <Badge
            variant="outline"
            className="border-warning/30 bg-warning/15 text-warning"
          >
            {member.paymentStatusLabel}
          </Badge>
        )
    }
  }

  const MemberActionsMenu = ({ member }: { member: MemberRecord }) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => {
            setSelectedMember(member)
            setDetailsOpen(true)
          }}
        >
          <Eye className="mr-2 h-4 w-4" />
          View Details
        </DropdownMenuItem>
        {member.status === "approved" ? (
          <DropdownMenuItem
            onClick={() => void handleAccountActiveToggle(member)}
          >
            {member.accountActive === false ? "Reactivate membership" : "Deactivate membership"}
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Members</h1>
        <div className="flex gap-2">
          <Button
            onClick={() => {
              setInviteResult(null)
              setAddFellowOpen(true)
            }}
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Add Fellow
          </Button>
        </div>
      </div>

      <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Total Members"
          value={approvedMembers.length}
          icon={Users}
          iconClassName="bg-primary/10 text-primary"
        />
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="h-full">
              <StatCard
                title="Active Members"
                value={activeMembers.length}
                icon={UserCheck}
                iconClassName="bg-primary/10 text-primary"
              />
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs space-y-1 px-3 py-2">
            <p className="font-medium">Active members by type</p>
            {activeTypeBreakdown.map((entry) => (
              <p key={entry.label}>
                {entry.label}: {entry.count}
              </p>
            ))}
          </TooltipContent>
        </Tooltip>
        <StatCard
          title="Inactive Members"
          value={inactiveMembers.length}
          icon={UserX}
          iconClassName="bg-muted text-muted-foreground"
        />
        <StatCard
          title="Pending Applications"
          value={totalPendingCount}
          icon={FileText}
          iconClassName="bg-warning/15 text-warning"
        />
        <StatCard
          title="Certificates Issued"
          value={certificateMembers.length}
          icon={Award}
          iconClassName="bg-info/15 text-info"
        />
      </div>

      <Tabs
        value={activeTab}
        onValueChange={(value) => {
          setActiveTab(value)
          const params = new URLSearchParams(searchParams.toString())
          if (value === "all-members") params.delete("tab")
          else params.set("tab", value)
          if (value !== "certificates") params.delete("issue")
          const query = params.toString()
          router.replace(query ? `/admin/members?${query}` : "/admin/members")
        }}
        className="space-y-6"
      >
        <TabsList className="inline-flex h-auto w-full justify-start gap-2 rounded-none border-0 bg-transparent p-0 shadow-none">
          <TabsTrigger value="all-members" className={tabTriggerClass}>
            All Members
          </TabsTrigger>
          <TabsTrigger value="pending" className={cn(tabTriggerClass, "gap-1.5")}>
            <span>Pending</span>
            {totalPendingCount > 0 && (
              <span className={pendingCountBadgeClass}>{totalPendingCount}</span>
            )}
          </TabsTrigger>
          <TabsTrigger value="organisations" className={cn(tabTriggerClass, "gap-1.5")}>
            <span>Organisations</span>
            {pendingOrganisationReviews.length > 0 && (
              <span className={pendingCountBadgeClass}>
                {pendingOrganisationReviews.length}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger value="engagement" className={tabTriggerClass}>
            Engagement
          </TabsTrigger>
          <TabsTrigger value="certificates" className={tabTriggerClass}>
            Certificates
          </TabsTrigger>
        </TabsList>

        {activeTab === "all-members" && (
          <Card className="border shadow-sm">
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-lg font-semibold">Member Records</h2>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <SearchBar
                    value={searchTerm}
                    onChange={setSearchTerm}
                    className="sm:w-[360px]"
                  />
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-[150px]">
                      <Filter className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                      <SelectValue placeholder="All Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="expired">Expired</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={membershipFilter} onValueChange={setMembershipFilter}>
                    <SelectTrigger className="w-full sm:w-[150px]">
                      <SelectValue placeholder="All Types" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Types</SelectItem>
                      <SelectItem value="student">Student</SelectItem>
                      <SelectItem value="ordinary">Ordinary</SelectItem>
                      <SelectItem value="lifetime">Lifetime</SelectItem>
                      <SelectItem value="organisation">Organisation</SelectItem>
                      <SelectItem value="fellowship">Fellowship</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="py-12 text-center text-muted-foreground">
                  Loading members...
                </div>
              ) : filteredAllMembers.length === 0 ? (
                <div className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
                  No members found.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="table-fixed">
                    <TableHeader>
                      <TableRow className="hover:bg-transparent border-b">
                        <TableHead className="w-[28%] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Member
                        </TableHead>
                        <TableHead className="w-[12%] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Member ID
                        </TableHead>
                        <TableHead className="w-[18%] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Membership
                        </TableHead>
                        <TableHead className="w-[110px] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Status
                        </TableHead>
                        <TableHead className="w-[12%] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Join Date
                        </TableHead>
                        <TableHead className="w-[12%] text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Certificate
                        </TableHead>
                        <TableHead className="w-[8%] text-right text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredAllMembers.map((member) => (
                        <TableRow key={member.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarFallback className="bg-muted text-xs font-medium text-muted-foreground">
                                  {getInitials(member.name)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-semibold">{member.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {member.email}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-sm">
                            {member.memberId ?? "—"}
                          </TableCell>
                          <TableCell>
                            <Badge className={membershipBadgeClass}>
                              {member.membershipLabel}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {getMembershipStatusBadge(member)}
                          </TableCell>
                          <TableCell>
                            {formatDisplayDate(
                              member.approvalDate ?? member.applicationDate
                            )}
                          </TableCell>
                          <TableCell>
                            {member.certificateIssued ? (
                              <Badge className="rounded-full border-0 bg-primary/15 font-normal text-primary hover:bg-primary/15">
                                <Award className="mr-1 h-3 w-3" />
                                Issued
                              </Badge>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1.5 font-normal"
                                onClick={() =>
                                  router.push(`/admin/members?tab=certificates&issue=${member.id}`)
                                }
                                disabled={
                                  !member.memberActive ||
                                  member.paymentStatus !== "verified"
                                }
                              >
                                <Award className="h-3.5 w-3.5" />
                                Issue
                              </Button>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <MemberActionsMenu member={member} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {activeTab === "pending" && (
          <div className="space-y-8">
            <Card className="border shadow-sm">
              <CardHeader>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Pending Membership Approvals
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {pendingApproval.length} new registrations ·{" "}
                      {pendingRenewals.length} renewal requests
                    </p>
                  </div>
                  <SearchBar
                    value={searchTerm}
                    onChange={setSearchTerm}
                    className="sm:w-[360px]"
                  />
                </div>
              </CardHeader>
              <CardContent>
            {isLoading ? (
              <div className="py-12 text-center text-muted-foreground">
                Loading applications...
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold">
                      Awaiting Payment Verification
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      These applications need payment review before membership
                      approval.
                    </p>
                  </div>

                  {filteredPendingPayment.length === 0 ? (
                    <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                      No applications awaiting payment verification.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredPendingPayment.map((member) => (
                        <div
                          key={member.id}
                          className="flex flex-col gap-4 rounded-xl border border-amber-100/80 bg-amber-50/40 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-4">
                            <Avatar className="h-12 w-12 shrink-0">
                              <AvatarFallback className="bg-white text-sm font-medium text-muted-foreground dark:bg-muted">
                                {getInitials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 space-y-2">
                              <div>
                                <p className="font-semibold">{member.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {member.email}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge className="rounded-full border border-border/60 bg-white/80 font-normal text-foreground hover:bg-white/80 dark:bg-muted/80 dark:hover:bg-muted/80">
                                  {member.membershipLabel}
                                </Badge>
                                <Badge className={paymentStatusBadgeClass}>
                                  Payment Pending - RM
                                  {member.paymentAmount.toFixed(2)}
                                </Badge>
                                <span className="font-mono text-xs text-muted-foreground">
                                  {member.applicationId}
                                </span>
                              </div>
                            </div>
                          </div>
                          <Button asChild className={cn("shrink-0", primaryActionBtnClass)}>
                            <Link href="/admin/payments">
                              <FileText className="mr-2 h-4 w-4" />
                              Review Payment
                            </Link>
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold">
                      New Registrations
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Payment verified — approve or reject these new membership
                      applications.
                    </p>
                  </div>

                  {filteredPendingApproval.length === 0 ? (
                    <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                      No applications awaiting membership approval.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredPendingApproval.map((member) => (
                        <div
                          key={member.id}
                          className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex min-w-0 flex-1 items-start gap-4">
                            <Avatar className="h-12 w-12 shrink-0">
                              <AvatarFallback className="bg-muted text-sm font-medium text-muted-foreground">
                                {getInitials(member.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0 flex-1 space-y-2">
                              <div>
                                <p className="font-semibold">{member.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {member.email}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge className="rounded-full border border-border/60 bg-muted/60 font-normal text-foreground hover:bg-muted/60">
                                  {member.membershipLabel}
                                </Badge>
                                <Badge className={paymentStatusBadgeClass}>
                                  Payment Verified - RM
                                  {member.paymentAmount.toFixed(2)}
                                </Badge>
                                <span className="font-mono text-xs text-muted-foreground">
                                  {member.applicationId}
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-wrap gap-2 sm:ml-4">
                            <Button
                              variant="outline"
                              onClick={() => {
                                setSelectedMember(member)
                                setDetailsOpen(true)
                              }}
                            >
                              <Eye className="mr-2 h-4 w-4" />
                              View Details
                            </Button>
                            <Button
                              variant="outline"
                              className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                              onClick={() => openAction(member, "reject")}
                            >
                              <XCircle className="mr-2 h-4 w-4" />
                              Reject
                            </Button>
                            <Button
                              className={primaryActionBtnClass}
                              onClick={() => openAction(member, "approve")}
                            >
                              <CheckCircle className="mr-2 h-4 w-4" />
                              Approve
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-semibold">Renewal Requests</h2>
                    <p className="text-sm text-muted-foreground">
                      Renewal payments waiting for verification.
                    </p>
                  </div>
                  {pendingRenewals.length === 0 ? (
                    <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
                      No renewal requests awaiting review.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pendingRenewals.map((renewal) => (
                        <div
                          key={renewal.id}
                          className="flex flex-col gap-4 rounded-xl border border-sky-100/80 bg-sky-50/40 p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1 space-y-2">
                            <div>
                              <p className="font-semibold">{renewal.memberName}</p>
                              <p className="text-sm text-muted-foreground">
                                {renewal.email}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge className="rounded-full border border-border/60 bg-white/80 font-normal text-foreground hover:bg-white/80 dark:bg-muted/80 dark:hover:bg-muted/80">
                                {renewal.membershipLabel}
                              </Badge>
                              <Badge className={paymentStatusBadgeClass}>
                                Renewal Pending - RM{renewal.amount.toFixed(2)}
                              </Badge>
                            </div>
                          </div>
                          <Button asChild className={cn("shrink-0", primaryActionBtnClass)}>
                            <Link href="/admin/payments">
                              <FileText className="mr-2 h-4 w-4" />
                              Review Renewal
                            </Link>
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "organisations" && (
          <div className="space-y-6">
            <Card className="border shadow-sm">
              <CardHeader>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-lg font-semibold">Pending organisation reviews</h2>
                  </div>
                  <Badge variant="secondary">
                    {pendingOrganisationReviews.length} pending
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                {pendingOrganisationReviews.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No organisations are waiting for review.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Member</TableHead>
                          <TableHead>Entered organisation</TableHead>
                          <TableHead>Standardised name</TableHead>
                          <TableHead className="text-right">Action</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pendingOrganisationReviews.map((review) => (
                          <TableRow key={review.id}>
                            <TableCell>
                              <p className="font-medium">{review.memberName}</p>
                              <p className="text-xs text-muted-foreground">
                                {review.memberIc} · {review.applicationId}
                              </p>
                            </TableCell>
                            <TableCell>{review.submittedName}</TableCell>
                            <TableCell>
                              <Input
                                value={standardisedNames[review.id] ?? review.submittedName}
                                onChange={(e) =>
                                  setStandardisedNames((current) => ({
                                    ...current,
                                    [review.id]: e.target.value,
                                  }))
                                }
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                className={primaryActionBtnClass}
                                disabled={reviewingOrganisationId === review.id}
                                onClick={() => handleReviewOrganisation(review.id)}
                              >
                                {reviewingOrganisationId === review.id
                                  ? "Saving..."
                                  : "Approve and add"}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="border shadow-sm">
              <CardHeader>
                <h2 className="text-lg font-semibold">Organisation list</h2>
                <p className="text-sm text-muted-foreground">
                  These names appear in the organisation dropdown for members.
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Add organisation"
                    value={newOrganisationName}
                    onChange={(e) => setNewOrganisationName(e.target.value)}
                  />
                  <Button onClick={handleAddOrganisation}>Add to list</Button>
                </div>
                {organisations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No organisations in the list yet.
                  </p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {organisations.map((organisation) => (
                      <div
                        key={organisation}
                        className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"
                      >
                        <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="min-w-0 flex-1 truncate">{organisation}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setOrganisationToRemove(organisation)}
                          aria-label={`Remove ${organisation}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {activeTab === "engagement" && <AdminMemberEngagement />}
        {activeTab === "certificates" && <AdminCertificatesPageContent />}
      </Tabs>

      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {selectedMember && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {selectedMember.status === "pending"
                    ? "Application Details"
                    : "Member Details"}
                </DialogTitle>
                <DialogDescription>
                  Application reference: {selectedMember.applicationId}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-5 text-sm">
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Personal details
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-muted-foreground">Full Name</p>
                      <p className="font-medium">{selectedMember.name}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Member ID</p>
                      <p className="font-medium font-mono">{selectedMember.memberId ?? "—"}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">IC/Passport</p>
                      <p className="font-medium">{selectedMember.icPassport}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Email</p>
                      <p className="font-medium break-all">{selectedMember.email}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Phone</p>
                      <p className="font-medium">{selectedMember.phone}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Date of Birth</p>
                      <p className="font-medium">{selectedMember.dateOfBirth}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Gender</p>
                      <p className="font-medium capitalize">{selectedMember.gender}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Occupation</p>
                      <p className="font-medium">{selectedMember.occupation}</p>
                    </div>
                    {selectedMember.membershipType === "student" ? (
                      <>
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">University</p>
                          <p className="font-medium">
                            {selectedMember.university || selectedMember.company || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">Programme of Study</p>
                          <p className="font-medium">
                            {selectedMember.programmeOfStudy || "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">
                            Relevant Field of Study
                          </p>
                          <p className="font-medium">
                            {selectedMember.fieldOfStudy || "—"}
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">Organisation</p>
                          <p className="font-medium">{selectedMember.company}</p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">
                            Academic Qualifications
                          </p>
                          <p className="font-medium">
                            {selectedMember.academicQualifications || "—"}
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">
                            Professional Background
                          </p>
                          <p className="font-medium">
                            {selectedMember.professionalBackground || "—"}
                          </p>
                        </div>
                        <div className="sm:col-span-2">
                          <p className="text-muted-foreground">
                            Relevant Field of Expertise
                          </p>
                          <p className="font-medium">
                            {selectedMember.fieldOfExpertise || "—"}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <div>
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Membership details
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-muted-foreground">Membership Type</p>
                      <p className="font-medium">{selectedMember.membershipLabel}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Membership Status</p>
                      <div className="mt-1">
                        {getMembershipStatusBadge(selectedMember)}
                      </div>
                    </div>
                    <div>
                      <p className="text-muted-foreground">
                        {selectedMember.status === "pending"
                          ? "Application Date"
                          : "Join Date"}
                      </p>
                      <p className="font-medium">
                        {formatDisplayDate(
                          selectedMember.status === "pending"
                            ? selectedMember.applicationDate
                            : selectedMember.approvalDate ??
                                selectedMember.applicationDate
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Expires</p>
                      <p className="font-medium">
                        {selectedMember.status === "pending"
                          ? "—"
                          : formatExpiry(selectedMember)}
                      </p>
                    </div>
                    {selectedMember.membershipType === "lifetime" && (
                      <>
                        <div>
                          <p className="text-muted-foreground">
                            Active Member Since
                          </p>
                          <p className="font-medium">
                            {selectedMember.memberSince
                              ? `${formatDisplayDate(selectedMember.memberSince)} (${selectedMember.memberSinceYear})`
                              : "—"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground">
                            Consecutive Years of Membership
                          </p>
                          <p className="font-medium">
                            {selectedMember.consecutiveMembershipYears ?? "—"}
                          </p>
                        </div>
                      </>
                    )}
                    <div>
                      <p className="text-muted-foreground">Payment Amount</p>
                      <p className="font-medium">
                        RM{selectedMember.paymentAmount.toFixed(2)}
                      </p>
                    </div>
                    {selectedMember.membershipType === "student" && (
                      <div className="sm:col-span-2">
                        <p className="text-muted-foreground">Student Status Proof</p>
                        {selectedMember.studentProof ? (
                          <div className="mt-2 space-y-2">
                            <p className="font-medium">
                              {selectedMember.studentProof.originalName}
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button variant="outline" size="sm" asChild>
                                <a
                                  href={selectedMember.studentProof.viewUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <Eye className="mr-2 h-4 w-4" />
                                  View student proof
                                </a>
                              </Button>
                              <Button variant="outline" size="sm" asChild>
                                <a
                                  href={`${selectedMember.studentProof.viewUrl}?download=1`}
                                  download
                                >
                                  Download
                                </a>
                              </Button>
                            </div>
                            {(selectedMember.studentProof.mimeType?.startsWith("image/") ||
                              /\.(jpg|jpeg|png)$/i.test(
                                selectedMember.studentProof.originalName
                              ) ||
                              /\.(jpg|jpeg|png)$/i.test(
                                selectedMember.studentProof.viewUrl
                              )) && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={selectedMember.studentProof.viewUrl}
                                alt="Student status proof"
                                className="max-h-64 rounded-lg border object-contain"
                              />
                            )}
                          </div>
                        ) : (
                          <p className="font-medium">Not uploaded</p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Annual fee payment history
                </p>
                {paymentHistoryLoading ? (
                  <p className="text-sm text-muted-foreground">
                    Loading payment history...
                  </p>
                ) : paymentHistory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No annual fee payments recorded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {paymentHistory.map((payment) => (
                      <div
                        key={payment.id}
                        className="flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-medium">
                            {payment.paymentType === "renewal"
                              ? "Renewal"
                              : "Registration"}{" "}
                            · {payment.membershipLabel}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Submitted {formatDisplayDate(payment.submittedDate)}
                            {payment.paymentVerifiedDate
                              ? ` · Verified ${formatDisplayDate(payment.paymentVerifiedDate)}`
                              : ""}
                          </p>
                        </div>
                        <div className="text-sm">
                          <p className="font-medium">
                            RM{payment.amount.toFixed(2)}
                          </p>
                          <p className="text-muted-foreground">
                            {payment.paymentStatusLabel}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {selectedMember.paymentRemarks && (
                <div>
                  <p className="mb-1 text-sm text-muted-foreground">
                    Payment Remarks
                  </p>
                  <p className="rounded-lg border bg-muted/30 p-3 text-sm">
                    {selectedMember.paymentRemarks}
                  </p>
                </div>
              )}
              {selectedMember.adminRemarks && (
                <div>
                  <p className="mb-1 text-sm text-muted-foreground">
                    Admin Remarks
                  </p>
                  <p className="rounded-lg border bg-muted/30 p-3 text-sm">
                    {selectedMember.adminRemarks}
                  </p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {getPaymentBadge(selectedMember)}
                {getApprovalBadge(selectedMember.status)}
              </div>
              {selectedMember.status === "approved" && (
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium">Activity and engagement</p>
                    <p className="text-xs text-muted-foreground">
                      Events organised, attended, volunteered, spoken at, and forum
                      or message records.
                    </p>
                  </div>
                  {engagementLoading ? (
                    <p className="text-sm text-muted-foreground">Loading activity...</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
                        <div className="rounded-lg border p-3">
                          <p className="text-muted-foreground">Organised</p>
                          <p className="text-lg font-semibold">
                            {memberEngagement?.eventsOrganised ?? 0}
                          </p>
                        </div>
                        <div className="rounded-lg border p-3">
                          <p className="text-muted-foreground">Attended</p>
                          <p className="text-lg font-semibold">
                            {memberEngagement?.eventsAttended ?? 0}
                          </p>
                        </div>
                        <div className="rounded-lg border p-3">
                          <p className="text-muted-foreground">Volunteer</p>
                          <p className="text-lg font-semibold">
                            {memberEngagement?.volunteerCount ?? 0}
                          </p>
                        </div>
                        <div className="rounded-lg border p-3">
                          <p className="text-muted-foreground">Speaker</p>
                          <p className="text-lg font-semibold">
                            {memberEngagement?.speakerCount ?? 0}
                          </p>
                        </div>
                      </div>
                      <MemberActivityList
                        activities={memberEngagement?.activities ?? []}
                      />
                    </>
                  )}
                </div>
              )}
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline" type="button">
                    Close
                  </Button>
                </DialogClose>
                <Button type="button" onClick={() => openEditMember(selectedMember)}>
                  <Pencil className="mr-2 h-4 w-4" />
                  Edit Information
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Member Information</DialogTitle>
          </DialogHeader>
          {selectedMember && (
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Member ID</Label>
                <Input className="w-full" value={selectedMember.memberId ?? "—"} disabled />
              </div>
              <div className="space-y-2">
                <Label>IC/Passport</Label>
                <Input className="w-full" value={selectedMember.icPassport} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editFullName">Full Name *</Label>
                <Input
                  id="editFullName"
                  className="w-full"
                  value={editForm.fullName}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, fullName: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editEmail">Email *</Label>
                <Input
                  id="editEmail"
                  className="w-full"
                  type="email"
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editPhone">Phone *</Label>
                <Input
                  id="editPhone"
                  className="w-full"
                  value={editForm.phone}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="editDob">Date of Birth *</Label>
                <Input
                  id="editDob"
                  className="w-full"
                  type="date"
                  value={editForm.dateOfBirth}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, dateOfBirth: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Gender *</Label>
                <Select
                  value={editForm.gender}
                  onValueChange={(value) =>
                    setEditForm((prev) => ({ ...prev, gender: value }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="editOccupation">Occupation *</Label>
                <Input
                  id="editOccupation"
                  className="w-full"
                  value={editForm.occupation}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, occupation: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Membership Type *</Label>
                <Select
                  value={editForm.membershipType}
                  onValueChange={(value) =>
                    setEditForm((prev) => ({
                      ...prev,
                      membershipType: value as RegistrationMembershipType,
                    }))
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ALL_MEMBERSHIP_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {editForm.membershipType !== "student" && (
              <div className="space-y-2">
                <OrganisationField
                  id="editCompany"
                  value={editForm.company}
                  onChange={(company) =>
                    setEditForm((prev) => ({ ...prev, company }))
                  }
                />
              </div>
              )}
              {editForm.membershipType === "student" ? (
                <>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="editUniversity">University *</Label>
                    <Input
                      id="editUniversity"
                      className="w-full"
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
                    <Label htmlFor="editProgramme">Programme of Study *</Label>
                    <Input
                      id="editProgramme"
                      className="w-full"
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
                    <Label htmlFor="editFieldOfStudy">
                      Relevant Field of Study *
                    </Label>
                    <Input
                      id="editFieldOfStudy"
                      className="w-full"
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
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="editAcademic">
                      Academic Qualifications *
                    </Label>
                    <Textarea
                      id="editAcademic"
                      className="w-full"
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
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="editProfessional">
                      Professional Background *
                    </Label>
                    <Textarea
                      id="editProfessional"
                      className="w-full"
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
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="editExpertise">
                      Relevant Field of Expertise *
                    </Label>
                    <Input
                      id="editExpertise"
                      className="w-full"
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
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="editRemarks">Admin Remarks</Label>
                <Textarea
                  id="editRemarks"
                  className="w-full"
                  rows={3}
                  value={editForm.adminRemarks}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, adminRemarks: e.target.value }))
                  }
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" type="button">
                Cancel
              </Button>
            </DialogClose>
            <Button type="button" onClick={() => void handleSaveMember()} disabled={isSavingMember}>
              {isSavingMember ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={addFellowOpen}
        onOpenChange={(open) => {
          setAddFellowOpen(open)
          if (!open) {
            setInviteResult(null)
            resetFellowForm()
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add Fellow Member</DialogTitle>
            <DialogDescription>
              Enter the same member details used for a normal membership. An
              invitation email with login credentials will be sent automatically.
            </DialogDescription>
          </DialogHeader>
          {inviteResult ? (
            <div className="space-y-3">
              <p className="text-sm">
                Invitation email sent to <strong>{inviteResult.email}</strong>.
                The fellow must set a password from the invitation before
                entering the system.
              </p>
              <div className="rounded-lg border bg-muted/30 p-3 text-sm break-all">
                {inviteResult.inviteUrl}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="fellowFullName">Full Name *</Label>
                <Input
                  id="fellowFullName"
                  value={fellowForm.fullName}
                  onChange={(e) =>
                    setFellowForm({ ...fellowForm, fullName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fellowIc">IC/Passport Number *</Label>
                <Input
                  id="fellowIc"
                  value={fellowForm.icPassport}
                  onChange={(e) =>
                    setFellowForm({ ...fellowForm, icPassport: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fellowEmail">Email Address *</Label>
                <Input
                  id="fellowEmail"
                  type="email"
                  value={fellowForm.email}
                  onChange={(e) =>
                    setFellowForm({ ...fellowForm, email: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fellowPhone">Phone Number *</Label>
                <Input
                  id="fellowPhone"
                  value={fellowForm.phone}
                  onChange={(e) =>
                    setFellowForm({ ...fellowForm, phone: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fellowDob">Date of Birth *</Label>
                <Input
                  id="fellowDob"
                  type="date"
                  value={fellowForm.dateOfBirth}
                  onChange={(e) =>
                    setFellowForm({ ...fellowForm, dateOfBirth: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fellowGender">Gender *</Label>
                <Select
                  value={fellowForm.gender}
                  onValueChange={(value) =>
                    setFellowForm({ ...fellowForm, gender: value })
                  }
                >
                  <SelectTrigger id="fellowGender">
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="fellowOccupation">Occupation *</Label>
                <Input
                  id="fellowOccupation"
                  value={fellowForm.occupation}
                  onChange={(e) =>
                    setFellowForm({ ...fellowForm, occupation: e.target.value })
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <OrganisationField
                  id="fellowCompany"
                  value={fellowForm.company}
                  onChange={(company) => setFellowForm({ ...fellowForm, company })}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Membership Type</Label>
                <Input value="Fellowship" readOnly />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="fellowAcademic">Academic Qualifications *</Label>
                <Textarea
                  id="fellowAcademic"
                  rows={3}
                  value={fellowForm.academicQualifications}
                  onChange={(e) =>
                    setFellowForm({
                      ...fellowForm,
                      academicQualifications: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="fellowProfessional">
                  Professional Background *
                </Label>
                <Textarea
                  id="fellowProfessional"
                  rows={3}
                  value={fellowForm.professionalBackground}
                  onChange={(e) =>
                    setFellowForm({
                      ...fellowForm,
                      professionalBackground: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="fellowExpertise">
                  Relevant Field of Expertise *
                </Label>
                <Input
                  id="fellowExpertise"
                  value={fellowForm.fieldOfExpertise}
                  onChange={(e) =>
                    setFellowForm({
                      ...fellowForm,
                      fieldOfExpertise: e.target.value,
                    })
                  }
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddFellowOpen(false)}>
              {inviteResult ? "Close" : "Cancel"}
            </Button>
            {!inviteResult && (
              <Button onClick={handleAddFellow} disabled={isAddingFellow}>
                {isAddingFellow ? "Adding..." : "Add Fellow and Send Invite"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={actionOpen} onOpenChange={setActionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {actionType === "approve"
                ? "Approve Membership"
                : "Reject Application"}
            </DialogTitle>
            <DialogDescription>
              {actionType === "approve"
                ? "Approve this application to issue a member ID and send the confirmation email."
                : "Provide a reason for rejecting this application."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="adminRemarks">
              {actionType === "reject" ? (
                <>
                  Rejection Reason <span className="text-destructive">*</span>
                </>
              ) : (
                "Admin Remarks"
              )}
            </Label>
            <Textarea
              id="adminRemarks"
              value={adminRemarks}
              onChange={(e) => setAdminRemarks(e.target.value)}
              placeholder={
                actionType === "reject"
                  ? "Explain why the application is being rejected..."
                  : "Optional notes for this approval..."
              }
              rows={4}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setActionOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={actionType === "approve" ? "default" : "destructive"}
              onClick={handleApprovalAction}
              className={cn(actionType === "approve" && primaryActionBtnClass)}
            >
              {actionType === "approve" ? "Approve Member" : "Reject Application"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(organisationToRemove)}
        onOpenChange={(open) => {
          if (!open) setOrganisationToRemove(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove organisation</DialogTitle>
            <DialogDescription>
              Remove {organisationToRemove} from the organisation list? Existing
              member records will keep their current organisation name.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setOrganisationToRemove(null)}
              disabled={isRemovingOrganisation}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleRemoveOrganisation()}
              disabled={isRemovingOrganisation}
            >
              {isRemovingOrganisation ? "Removing..." : "Remove"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}

export default function AdminMembersPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-12 text-center text-muted-foreground">
          Loading members...
        </div>
      }
    >
      <AdminMembersPageContent />
    </React.Suspense>
  )
}
