import {
  CERTIFICATE_SIGNATORIES,
  CERTIFICATE_SOCIETY_LINE,
  DEFAULT_CERTIFICATE_TEMPLATE_SRC,
  getCertificateWording,
  type MembershipCertificateData,
} from "@/lib/membership-certificate"
import {
  ALL_MEMBERSHIP_OPTIONS,
  type RegistrationMembershipType,
} from "@/lib/membership-config"
import { buildCertificateNumber } from "@/lib/certificate-utils"

export type CertificateWording = {
  title: string
  certifyLine: string
}

export type CertificateTemplateData = {
  templateImageUrl: string
  customTemplate: boolean
  societyLine: string
  chairName: string
  chairRole: string
  secretaryName: string
  secretaryRole: string
  chairSignatureUrl: string
  secretarySignatureUrl: string
  customChairSignature: boolean
  customSecretarySignature: boolean
  wording: Record<RegistrationMembershipType, CertificateWording>
  updatedAt?: string
}

export function getDefaultCertificateTemplate(): CertificateTemplateData {
  const wording = Object.fromEntries(
    ALL_MEMBERSHIP_OPTIONS.map((option) => [
      option.value,
      getCertificateWording(option.value),
    ])
  ) as Record<RegistrationMembershipType, CertificateWording>

  return {
    templateImageUrl: DEFAULT_CERTIFICATE_TEMPLATE_SRC,
    customTemplate: false,
    societyLine: CERTIFICATE_SOCIETY_LINE,
    chairName: CERTIFICATE_SIGNATORIES.chair.name,
    chairRole: CERTIFICATE_SIGNATORIES.chair.role,
    secretaryName: CERTIFICATE_SIGNATORIES.secretary.name,
    secretaryRole: CERTIFICATE_SIGNATORIES.secretary.role,
    chairSignatureUrl: "",
    secretarySignatureUrl: "",
    customChairSignature: false,
    customSecretarySignature: false,
    wording,
  }
}

export function applyCertificateTemplate(
  template: CertificateTemplateData,
  input: {
    memberName: string
    memberId: string
    certificateNumber?: string | null
    issueDate?: Date | string | null
    membershipType: RegistrationMembershipType
  }
): MembershipCertificateData {
  const wording =
    template.wording[input.membershipType] ??
    getCertificateWording(input.membershipType)

  return {
    memberName: input.memberName,
    memberId: input.memberId,
    certificateNumber:
      input.certificateNumber?.trim().startsWith("PECAMP-")
        ? input.certificateNumber.trim()
        : buildCertificateNumber(input.memberId, input.issueDate),
    membershipType: input.membershipType,
    title: wording.title,
    certifyLine: wording.certifyLine,
    societyLine: template.societyLine,
    chairName: template.chairName,
    chairRole: template.chairRole,
    secretaryName: template.secretaryName,
    secretaryRole: template.secretaryRole,
    chairSignatureSrc: template.chairSignatureUrl,
    secretarySignatureSrc: template.secretarySignatureUrl,
    customChairSignature: template.customChairSignature,
    customSecretarySignature: template.customSecretarySignature,
    templateSrc: template.templateImageUrl,
    customTemplate: template.customTemplate,
  }
}
