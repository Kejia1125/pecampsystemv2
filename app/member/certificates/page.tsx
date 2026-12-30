"use client"

import * as React from "react"
import { Award, Download } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { MembershipCertificate } from "@/components/membership-certificate"
import { useMemberProfile } from "@/components/member-profile-provider"
import {
  applyCertificateTemplate,
  getDefaultCertificateTemplate,
  type CertificateTemplateData,
} from "@/lib/certificate-template-shared"
import {
  buildMembershipCertificate,
  getCertificateStatus,
} from "@/lib/certificate-utils"
import { formatMemberDate } from "@/lib/member-profile"
import {
  downloadMembershipCertificatePdf,
  downloadMembershipCertificatePng,
} from "@/lib/membership-certificate"
import { PortalPageHeader } from "@/components/portal-page-header"

function statusMessage(status: ReturnType<typeof getCertificateStatus>) {
  switch (status) {
    case "pending":
      return "Your membership certificate will be available after the administrator issues it."
    case "expired":
      return "Your membership has expired. Renew your membership to keep using this certificate."
    case "inactive":
      return "Your membership is inactive, so this certificate cannot be downloaded."
    case "unavailable":
      return "A membership certificate is not available for this account."
    default:
      return "View your issued membership certificate and download a PDF or PNG copy."
  }
}

export default function MemberCertificatesPage() {
  const { profile, isLoading, error } = useMemberProfile()
  const [liveProfile, setLiveProfile] = React.useState(profile)
  const [template, setTemplate] = React.useState<CertificateTemplateData>(
    getDefaultCertificateTemplate()
  )
  const [downloadingFormat, setDownloadingFormat] = React.useState<"pdf" | "png" | null>(
    null
  )

  const loadCertificateData = React.useCallback(async () => {
    try {
      const [profileRes, templateRes] = await Promise.all([
        fetch("/api/member/me", { cache: "no-store" }),
        fetch("/api/certificates/template", { cache: "no-store" }),
      ])
      const profileData = await profileRes.json()
      const templateData = await templateRes.json()
      if (profileRes.ok) setLiveProfile(profileData)
      if (templateRes.ok) setTemplate(templateData)
    } catch {
      // Keep the last loaded certificate if a refresh fails.
    }
  }, [])

  React.useEffect(() => {
    setLiveProfile(profile)
  }, [profile])

  React.useEffect(() => {
    void loadCertificateData()
    const refreshOnFocus = () => {
      void loadCertificateData()
    }
    window.addEventListener("focus", refreshOnFocus)
    return () => window.removeEventListener("focus", refreshOnFocus)
  }, [loadCertificateData])

  const currentProfile = liveProfile ?? profile

  if (isLoading && !currentProfile) {
    return <p className="text-muted-foreground">Loading certificate...</p>
  }

  if ((error && !currentProfile) || !currentProfile) {
    return <p className="text-destructive">{error ?? "Unable to load certificate"}</p>
  }

  const certificate = buildMembershipCertificate(currentProfile)
  const status = getCertificateStatus(currentProfile)
  const canDownload = Boolean(certificate) && (status === "valid" || status === "expired")

  const certificateData = certificate
    ? applyCertificateTemplate(template, {
        memberName:
          currentProfile.certificateRecipientName || currentProfile.fullName,
        memberId:
          currentProfile.memberId ||
          currentProfile.certificateMemberId ||
          currentProfile.icPassport,
        certificateNumber: currentProfile.certificateNumber,
        issueDate: currentProfile.certificateIssueDate,
        membershipType: currentProfile.membershipType,
      })
    : null

  const handleDownload = async (format: "pdf" | "png") => {
    if (!certificateData || !certificate) return
    setDownloadingFormat(format)
    try {
      const filename = `${certificate.verificationCode || currentProfile.memberId || "pecamp-certificate"}`
      if (format === "png") {
        await downloadMembershipCertificatePng(certificateData, filename)
        toast.success("Certificate PNG downloaded")
      } else {
        await downloadMembershipCertificatePdf(certificateData, filename)
        toast.success("Certificate PDF downloaded")
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to download certificate")
    } finally {
      setDownloadingFormat(null)
    }
  }

  return (
    <div className="space-y-6">
      <PortalPageHeader
        title="Certificates"
        description={statusMessage(status)}
        actions={
          canDownload ? (
            <>
              <Button
                variant="outline"
                onClick={() => void handleDownload("png")}
                disabled={Boolean(downloadingFormat)}
              >
                <Download className="mr-2 h-4 w-4" />
                {downloadingFormat === "png" ? "Preparing PNG..." : "Download PNG"}
              </Button>
              <Button
                onClick={() => void handleDownload("pdf")}
                disabled={Boolean(downloadingFormat)}
              >
                <Download className="mr-2 h-4 w-4" />
                {downloadingFormat === "pdf" ? "Preparing PDF..." : "Download PDF"}
              </Button>
            </>
          ) : null
        }
      />

      {certificate && certificateData ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-primary" />
              {certificate.title}
            </CardTitle>
            <CardDescription>
              Certificate No. {certificate.verificationCode} · Issued{" "}
              {formatMemberDate(certificate.issueDate)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MembershipCertificate data={certificateData} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <Award className="h-10 w-10 text-muted-foreground" />
            <p className="font-medium">Certificate not issued yet</p>
            <p className="max-w-md text-sm text-muted-foreground">
              {statusMessage(status)}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
