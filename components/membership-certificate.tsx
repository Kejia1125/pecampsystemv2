"use client"

import * as React from "react"
import {
  renderMembershipCertificateCanvas,
  type MembershipCertificateData,
} from "@/lib/membership-certificate"

export function MembershipCertificate({
  data,
}: {
  data: MembershipCertificateData
}) {
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let cancelled = false
    let objectUrl: string | null = null

    void renderMembershipCertificateCanvas(data)
      .then((canvas) => {
        if (cancelled) return
        objectUrl = canvas.toDataURL("image/png")
        setPreviewUrl(objectUrl)
        setError(null)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to render certificate")
        }
      })

    return () => {
      cancelled = true
    }
  }, [
    data.memberId,
    data.certificateNumber,
    data.memberName,
    data.membershipType,
    data.title,
    data.certifyLine,
    data.societyLine,
    data.chairName,
    data.chairRole,
    data.secretaryName,
    data.secretaryRole,
    data.chairSignatureSrc,
    data.secretarySignatureSrc,
    data.customChairSignature,
    data.customSecretarySignature,
    data.templateSrc,
    data.customTemplate,
  ])

  if (error) {
    return <p className="text-sm text-muted-foreground">{error}</p>
  }

  if (!previewUrl) {
    return (
      <div className="flex aspect-[11/8.5] items-center justify-center rounded-lg border bg-muted/30 text-sm text-muted-foreground">
        Preparing certificate...
      </div>
    )
  }

  return (
    <img
      src={previewUrl}
      alt={`${data.memberName} membership certificate`}
      className="h-auto w-full rounded-lg border bg-white shadow-sm"
    />
  )
}
