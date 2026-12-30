import type { RegistrationMembershipType } from "@/lib/membership-config"

export type MembershipBackgroundFields = {
  university?: string
  programmeOfStudy?: string
  fieldOfStudy?: string
  academicQualifications?: string
  professionalBackground?: string
  fieldOfExpertise?: string
}

export function isStudentMembership(type?: string | null) {
  return type === "student"
}

export function readBackgroundFields(
  source: Record<string, unknown> | FormData
): MembershipBackgroundFields {
  const read = (key: keyof MembershipBackgroundFields) => {
    const value =
      source instanceof FormData ? source.get(key)?.toString() : source[key]
    return typeof value === "string" ? value.trim() : ""
  }

  return {
    university: read("university"),
    programmeOfStudy: read("programmeOfStudy"),
    fieldOfStudy: read("fieldOfStudy"),
    academicQualifications: read("academicQualifications"),
    professionalBackground: read("professionalBackground"),
    fieldOfExpertise: read("fieldOfExpertise"),
  }
}

export function getBackgroundFieldError(
  membershipType: string,
  fields: MembershipBackgroundFields
) {
  if (isStudentMembership(membershipType)) {
    if (!fields.university) return "University is required"
    if (!fields.programmeOfStudy) return "Programme of study is required"
    if (!fields.fieldOfStudy) return "Relevant field of study is required"
    return null
  }

  if (!fields.academicQualifications) return "Academic qualifications are required"
  if (!fields.professionalBackground) return "Professional background is required"
  if (!fields.fieldOfExpertise) return "Relevant field of expertise is required"
  return null
}

export function serializeBackgroundFields(
  source: MembershipBackgroundFields
): Required<MembershipBackgroundFields> {
  return {
    university: source.university ?? "",
    programmeOfStudy: source.programmeOfStudy ?? "",
    fieldOfStudy: source.fieldOfStudy ?? "",
    academicQualifications: source.academicQualifications ?? "",
    professionalBackground: source.professionalBackground ?? "",
    fieldOfExpertise: source.fieldOfExpertise ?? "",
  }
}

export function backgroundFieldsForType(
  membershipType: RegistrationMembershipType | string,
  fields: MembershipBackgroundFields
) {
  if (isStudentMembership(membershipType)) {
    return {
      university: fields.university ?? "",
      programmeOfStudy: fields.programmeOfStudy ?? "",
      fieldOfStudy: fields.fieldOfStudy ?? "",
    }
  }

  return {
    academicQualifications: fields.academicQualifications ?? "",
    professionalBackground: fields.professionalBackground ?? "",
    fieldOfExpertise: fields.fieldOfExpertise ?? "",
  }
}

export function applyBackgroundFields(
  target: MembershipBackgroundFields,
  membershipType: string,
  fields: MembershipBackgroundFields
) {
  if (isStudentMembership(membershipType)) {
    target.university = fields.university ?? ""
    target.programmeOfStudy = fields.programmeOfStudy ?? ""
    target.fieldOfStudy = fields.fieldOfStudy ?? ""
    return
  }

  target.academicQualifications = fields.academicQualifications ?? ""
  target.professionalBackground = fields.professionalBackground ?? ""
  target.fieldOfExpertise = fields.fieldOfExpertise ?? ""
}
