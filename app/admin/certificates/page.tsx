"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { SearchBar } from "@/components/search-bar"
import { MembershipCertificate } from "@/components/membership-certificate"
import { matchesMemberSearch } from "@/lib/member-search"
import {
  applyCertificateTemplate,
  type CertificateTemplateData,
} from "@/lib/certificate-template-shared"
import { ALL_MEMBERSHIP_OPTIONS, type RegistrationMembershipType } from "@/lib/membership-config"
import { Award, Download, Pencil } from "lucide-react"
import {
  downloadMembershipCertificatePdf,
  downloadMembershipCertificatePng,
} from "@/lib/membership-certificate"
import { toast } from "sonner"
import { formatIsoDate } from "@/lib/date-format"

type CertificateMember = {
  id: string
  name: string
  email: string
  icPassport: string
  memberId: string | null
  company: string
  membershipType: RegistrationMembershipType
  membershipLabel: string
  memberActive: boolean
  paymentStatus: string
  certificateIssued: boolean
  certificateNumber: string | null
  certificateIssueDate: string | null
  approvalDate: string | null
  certificateRecipientName: string
  certificateMemberId: string
}

function formatDate(value: string | null) {
  return formatIsoDate(value)
}

export function AdminCertificatesPageContent() {
  const searchParams = useSearchParams()
  const issueId = searchParams.get("issue")
  const openedIssueId = React.useRef<string | null>(null)

  const clearIssueQuery = React.useCallback(() => {
    if (!issueId) return
    openedIssueId.current = issueId
    const params = new URLSearchParams(window.location.search)
    params.delete("issue")
    const nextUrl = params.toString()
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname
    window.history.replaceState(window.history.state, "", nextUrl)
  }, [issueId])
  const [members, setMembers] = React.useState<CertificateMember[]>([])
  const [template, setTemplate] = React.useState<CertificateTemplateData | null>(null)
  const [templateForm, setTemplateForm] = React.useState<CertificateTemplateData | null>(null)
  const [previewType, setPreviewType] = React.useState<RegistrationMembershipType>("fellowship")
  const [searchTerm, setSearchTerm] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  const [isSavingTemplate, setIsSavingTemplate] = React.useState(false)
  const [isSavingMember, setIsSavingMember] = React.useState(false)
  const [downloadingFormat, setDownloadingFormat] = React.useState<"pdf" | "png" | null>(
    null
  )
  const [selectedMember, setSelectedMember] = React.useState<CertificateMember | null>(null)
  const [recipientName, setRecipientName] = React.useState("")
  const [memberId, setMemberId] = React.useState("")
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const chairSignatureInputRef = React.useRef<HTMLInputElement>(null)
  const secretarySignatureInputRef = React.useRef<HTMLInputElement>(null)

  const loadCertificates = React.useCallback(async () => {
    try {
      const res = await fetch("/api/admin/certificates")
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to load certificates")
      setMembers(data.members ?? [])
      setTemplate(data.template)
      setTemplateForm(data.template)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load certificates")
    } finally {
      setIsLoading(false)
    }
  }, [])

  React.useEffect(() => {
    void loadCertificates()
  }, [loadCertificates])

  const openMemberEditor = React.useCallback((member: CertificateMember) => {
    if (!member.certificateIssued) {
      if (!member.memberActive) {
        toast.error("Cannot issue certificate for expired membership")
        return
      }
      if (member.paymentStatus !== "verified") {
        toast.error("Payment must be verified before issuing a certificate")
        return
      }
    }

    setSelectedMember(member)
    setRecipientName(member.certificateRecipientName || member.name)
    setMemberId(member.memberId || member.certificateMemberId || member.icPassport)
  }, [])

  React.useEffect(() => {
    if (!issueId || members.length === 0) return
    if (openedIssueId.current === issueId) return
    const member = members.find((item) => item.id === issueId)
    if (!member) return
    openedIssueId.current = issueId
    openMemberEditor(member)
  }, [issueId, members, openMemberEditor])

  const filteredMembers = members
    .filter((member) =>
      matchesMemberSearch(searchTerm, {
        name: member.name,
        icPassport: member.icPassport,
        memberId: member.memberId,
        certificateNumber: member.certificateNumber,
        institution: member.company,
      })
    )
    .sort((a, b) => {
      if (a.certificateIssued !== b.certificateIssued) {
        return a.certificateIssued ? 1 : -1
      }
      const dateA = a.certificateIssued
        ? a.certificateIssueDate ?? a.approvalDate
        : a.approvalDate
      const dateB = b.certificateIssued
        ? b.certificateIssueDate ?? b.approvalDate
        : b.approvalDate
      return new Date(dateB ?? 0).getTime() - new Date(dateA ?? 0).getTime()
    })

  const issuedCount = members.filter((member) => member.certificateIssued).length
  const pendingCount = members.filter(
    (member) =>
      !member.certificateIssued &&
      member.memberActive &&
      member.paymentStatus === "verified"
  ).length

  const previewData =
    template && selectedMember
      ? applyCertificateTemplate(template, {
          memberName: recipientName,
          memberId,
          certificateNumber: selectedMember.certificateNumber,
          issueDate: selectedMember.certificateIssueDate,
          membershipType: selectedMember.membershipType,
        })
      : null

  const masterPreview =
    templateForm &&
    applyCertificateTemplate(templateForm, {
      memberName: "RECIPIENT NAME",
      memberId: "M300",
      certificateNumber: "PECAMP-2026-M300",
      membershipType: previewType,
    })

  const handleDownloadCertificate = async (format: "pdf" | "png") => {
    if (!previewData || !selectedMember) return
    setDownloadingFormat(format)
    try {
      const filename =
        selectedMember.certificateNumber ||
        selectedMember.memberId ||
        selectedMember.icPassport ||
        "pecamp-certificate"
      if (format === "png") {
        await downloadMembershipCertificatePng(previewData, filename)
        toast.success("Certificate PNG downloaded")
      } else {
        await downloadMembershipCertificatePdf(previewData, filename)
        toast.success("Certificate PDF downloaded")
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download certificate")
    } finally {
      setDownloadingFormat(null)
    }
  }

  const saveMemberCertificate = async () => {
    if (!selectedMember) return
    if (!recipientName.trim() || !memberId.trim()) {
      toast.error("Recipient name and member ID are required")
      return
    }

    const memberRecordId = selectedMember.id
    const issued = selectedMember.certificateIssued
    const name = recipientName.trim()
    const certificateMemberId = memberId.trim()
    const previousMembers = members
    setMembers((current) =>
      current.map((member) =>
        member.id === memberRecordId
          ? {
              ...member,
              certificateIssued: true,
              certificateIssueDate: new Date().toISOString(),
              certificateRecipientName: name,
              certificateMemberId,
              certificateNumber: member.certificateNumber ?? "Issued",
            }
          : member
      )
    )
    toast.success(issued ? "Certificate updated" : `Certificate issued for ${name}`)
    setSelectedMember(null)
    clearIssueQuery()
    setIsSavingMember(true)
    try {
      const res = await fetch(`/api/admin/members/${memberRecordId}/certificate`, {
        method: issued ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberName: name,
          memberId: certificateMemberId,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to save certificate")

      await loadCertificates()
    } catch (err) {
      setMembers(previousMembers)
      toast.error(err instanceof Error ? err.message : "Failed to save certificate")
    } finally {
      setIsSavingMember(false)
    }
  }

  const saveTemplate = async () => {
    if (!templateForm) return
    setIsSavingTemplate(true)
    try {
      const res = await fetch("/api/admin/certificates/template", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateForm),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to save master template")
      setTemplate(data)
      setTemplateForm(data)
      toast.success("Master template updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save master template")
    } finally {
      setIsSavingTemplate(false)
    }
  }

  const uploadTemplateImage = async (file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    try {
      const res = await fetch("/api/admin/certificates/template/image", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to upload template image")
      setTemplate(data)
      setTemplateForm(data)
      toast.success("Master template image updated")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload template image")
    }
  }

  const resetTemplateImage = async () => {
    try {
      const res = await fetch("/api/admin/certificates/template/image", {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to restore default template")
      setTemplate(data)
      setTemplateForm(data)
      toast.success("Default template image restored")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore default template")
    }
  }

  const uploadSignature = async (role: "chair" | "secretary", file: File) => {
    const formData = new FormData()
    formData.append("role", role)
    formData.append("file", file)
    try {
      const res = await fetch("/api/admin/certificates/template/signature", {
        method: "POST",
        body: formData,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to upload signature")
      setTemplate(data)
      setTemplateForm(data)
      toast.success(
        role === "chair" ? "Chair signature updated" : "Secretary signature updated"
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to upload signature")
    }
  }

  const resetSignature = async (role: "chair" | "secretary") => {
    try {
      const res = await fetch(
        `/api/admin/certificates/template/signature?role=${role}`,
        { method: "DELETE" }
      )
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to restore signature")
      setTemplate(data)
      setTemplateForm(data)
      toast.success(
        role === "chair"
          ? "Default chair signature restored"
          : "Default secretary signature restored"
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to restore signature")
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Certificates</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Approved members</p>
            <p className="mt-2 text-3xl font-bold">{isLoading ? "..." : members.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Certificates issued</p>
            <p className="mt-2 text-3xl font-bold">{isLoading ? "..." : issuedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Ready to issue</p>
            <p className="mt-2 text-3xl font-bold">{isLoading ? "..." : pendingCount}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="members" className="space-y-6">
        <TabsList>
          <TabsTrigger value="members">Member certificates</TabsTrigger>
          <TabsTrigger value="template">Master template</TabsTrigger>
        </TabsList>

        <TabsContent value="members">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle>Member certificates</CardTitle>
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
                <p className="py-12 text-center text-muted-foreground">Loading certificates...</p>
              ) : filteredMembers.length === 0 ? (
                <p className="py-12 text-center text-muted-foreground">No approved members found.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Member</TableHead>
                        <TableHead>Member ID</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Certificate</TableHead>
                        <TableHead>Issue date</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredMembers.map((member) => (
                        <TableRow key={member.id}>
                          <TableCell>
                            <p className="font-medium">{member.name}</p>
                            <p className="text-sm text-muted-foreground">{member.company}</p>
                          </TableCell>
                          <TableCell className="font-mono text-sm">
                            {member.memberId ?? member.certificateMemberId ?? "—"}
                          </TableCell>
                          <TableCell>{member.membershipLabel}</TableCell>
                          <TableCell>
                            {member.certificateIssued ? (
                              <Badge className="bg-primary/15 text-primary hover:bg-primary/15">
                                {member.certificateNumber || member.memberId}
                              </Badge>
                            ) : (
                              <Badge variant="outline">Not issued</Badge>
                            )}
                          </TableCell>
                          <TableCell>{formatDate(member.certificateIssueDate)}</TableCell>
                          <TableCell className="text-right">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openMemberEditor(member)}
                              disabled={
                                !member.certificateIssued &&
                                (!member.memberActive || member.paymentStatus !== "verified")
                              }
                            >
                              {member.certificateIssued ? (
                                <>
                                  <Pencil className="mr-1.5 h-3.5 w-3.5" />
                                  Edit
                                </>
                              ) : (
                                <>
                                  <Award className="mr-1.5 h-3.5 w-3.5" />
                                  Issue
                                </>
                              )}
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
        </TabsContent>

        <TabsContent value="template">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <Card>
              <CardHeader>
                <CardTitle>Master template preview</CardTitle>
                <CardDescription>
                  Recipient name and member ID are sample values. Other text comes from the master template.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Preview membership type</Label>
                  <Select
                    value={previewType}
                    onValueChange={(value) =>
                      setPreviewType(value as RegistrationMembershipType)
                    }
                  >
                    <SelectTrigger>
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
                {masterPreview ? (
                  <MembershipCertificate data={masterPreview} />
                ) : (
                  <p className="text-sm text-muted-foreground">Loading template...</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5" />
                  Edit master template
                </CardTitle>
                <CardDescription>
                  These details apply to every member certificate.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {templateForm && (
                  <>
                    <div className="space-y-2">
                      <Label>Template image</Label>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Upload image
                        </Button>
                        {templateForm.customTemplate && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => void resetTemplateImage()}
                          >
                            Restore default
                          </Button>
                        )}
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.target.files?.[0]
                          if (file) void uploadTemplateImage(file)
                          event.target.value = ""
                        }}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label>Membership type wording</Label>
                      <Select
                        value={previewType}
                        onValueChange={(value) =>
                          setPreviewType(value as RegistrationMembershipType)
                        }
                      >
                        <SelectTrigger>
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

                    <div className="space-y-2">
                      <Label htmlFor="template-title">Certificate title</Label>
                      <Input
                        id="template-title"
                        value={templateForm.wording[previewType].title}
                        onChange={(event) =>
                          setTemplateForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  wording: {
                                    ...prev.wording,
                                    [previewType]: {
                                      ...prev.wording[previewType],
                                      title: event.target.value,
                                    },
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="template-certify">Certification line</Label>
                      <Input
                        id="template-certify"
                        value={templateForm.wording[previewType].certifyLine}
                        onChange={(event) =>
                          setTemplateForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  wording: {
                                    ...prev.wording,
                                    [previewType]: {
                                      ...prev.wording[previewType],
                                      certifyLine: event.target.value,
                                    },
                                  },
                                }
                              : prev
                          )
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="template-society">Society line</Label>
                      <Input
                        id="template-society"
                        value={templateForm.societyLine}
                        onChange={(event) =>
                          setTemplateForm((prev) =>
                            prev ? { ...prev, societyLine: event.target.value } : prev
                          )
                        }
                      />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="template-chair-name">Chair name</Label>
                        <Input
                          id="template-chair-name"
                          value={templateForm.chairName}
                          onChange={(event) =>
                            setTemplateForm((prev) =>
                              prev ? { ...prev, chairName: event.target.value } : prev
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="template-chair-role">Chair role</Label>
                        <Input
                          id="template-chair-role"
                          value={templateForm.chairRole}
                          onChange={(event) =>
                            setTemplateForm((prev) =>
                              prev ? { ...prev, chairRole: event.target.value } : prev
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2 sm:col-span-2">
                        <Label>Chair signature</Label>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => chairSignatureInputRef.current?.click()}
                          >
                            Upload chair signature
                          </Button>
                          {templateForm.customChairSignature && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => void resetSignature("chair")}
                            >
                              Restore default
                            </Button>
                          )}
                        </div>
                        <input
                          ref={chairSignatureInputRef}
                          type="file"
                          accept="image/png,image/jpeg"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            if (file) void uploadSignature("chair", file)
                            event.target.value = ""
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="template-secretary-name">Secretary name</Label>
                        <Input
                          id="template-secretary-name"
                          value={templateForm.secretaryName}
                          onChange={(event) =>
                            setTemplateForm((prev) =>
                              prev ? { ...prev, secretaryName: event.target.value } : prev
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="template-secretary-role">Secretary role</Label>
                        <Input
                          id="template-secretary-role"
                          value={templateForm.secretaryRole}
                          onChange={(event) =>
                            setTemplateForm((prev) =>
                              prev ? { ...prev, secretaryRole: event.target.value } : prev
                            )
                          }
                        />
                      </div>
                      <div className="space-y-2 sm:col-span-2">
                        <Label>Secretary signature</Label>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => secretarySignatureInputRef.current?.click()}
                          >
                            Upload secretary signature
                          </Button>
                          {templateForm.customSecretarySignature && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => void resetSignature("secretary")}
                            >
                              Restore default
                            </Button>
                          )}
                        </div>
                        <input
                          ref={secretarySignatureInputRef}
                          type="file"
                          accept="image/png,image/jpeg"
                          className="hidden"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            if (file) void uploadSignature("secretary", file)
                            event.target.value = ""
                          }}
                        />
                      </div>
                    </div>
                    <Button onClick={() => void saveTemplate()} disabled={isSavingTemplate}>
                      {isSavingTemplate ? "Saving..." : "Save master template"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog
        open={Boolean(selectedMember)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedMember(null)
            clearIssueQuery()
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedMember?.certificateIssued
                ? "Edit member certificate"
                : "Review certificate before issuing"}
            </DialogTitle>
            <DialogDescription>
              The certificate shows the member number, such as (M018). The certificate ID uses the format PECAMP-2026-M018.
            </DialogDescription>
          </DialogHeader>
          {previewData && (
            <div className="space-y-4">
              <MembershipCertificate data={previewData} />
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="certificate-name">Recipient name</Label>
                  <Input
                    id="certificate-name"
                    value={recipientName}
                    onChange={(event) => setRecipientName(event.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="certificate-member-id">Member ID</Label>
                  <Input
                    id="certificate-member-id"
                    value={selectedMember?.memberId || memberId}
                    disabled
                  />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label htmlFor="certificate-number">Certificate number</Label>
                  <Input
                    id="certificate-number"
                    value={
                      previewData?.certificateNumber ||
                      selectedMember?.certificateNumber ||
                      ""
                    }
                    disabled
                  />
                </div>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {selectedMember?.certificateIssued && previewData ? (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleDownloadCertificate("png")}
                    disabled={Boolean(downloadingFormat)}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {downloadingFormat === "png" ? "Preparing PNG..." : "Download PNG"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleDownloadCertificate("pdf")}
                    disabled={Boolean(downloadingFormat)}
                  >
                    <Download className="mr-2 h-4 w-4" />
                    {downloadingFormat === "pdf" ? "Preparing PDF..." : "Download PDF"}
                  </Button>
                </>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setSelectedMember(null)
                clearIssueQuery()
              }}
            >
              Cancel
            </Button>
            <Button onClick={() => void saveMemberCertificate()} disabled={isSavingMember}>
              {isSavingMember
                ? "Saving..."
                : selectedMember?.certificateIssued
                  ? "Save changes"
                  : "Issue certificate"}
            </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function CertificatesRedirect() {
  const router = useRouter()
  const searchParams = useSearchParams()

  React.useEffect(() => {
    const issue = searchParams.get("issue")
    router.replace(
      issue
        ? `/admin/members?tab=certificates&issue=${encodeURIComponent(issue)}`
        : "/admin/members?tab=certificates"
    )
  }, [router, searchParams])

  return (
    <div className="py-12 text-center text-muted-foreground">
      Opening certificates...
    </div>
  )
}

export default function AdminCertificatesPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-12 text-center text-muted-foreground">
          Loading certificates...
        </div>
      }
    >
      <CertificatesRedirect />
    </React.Suspense>
  )
}
