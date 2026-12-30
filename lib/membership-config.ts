export type RegistrationMembershipType =
  | "lifetime"
  | "ordinary"
  | "student"
  | "organisation"
  | "fellowship"

export const MEMBERSHIP_OPTIONS: {
  value: RegistrationMembershipType
  label: string
  fee: number
  category: "Life" | "Annual"
}[] = [
  { value: "lifetime", label: "Lifetime Membership", fee: 300, category: "Life" },
  { value: "ordinary", label: "Ordinary Membership (Annual)", fee: 150, category: "Annual" },
  { value: "student", label: "Student Membership (Annual)", fee: 50, category: "Annual" },
  {
    value: "organisation",
    label: "Organisation Membership (Annual)",
    fee: 300,
    category: "Annual",
  },
]

export const FELLOWSHIP_MEMBERSHIP = {
  value: "fellowship" as const,
  label: "Fellowship",
  fee: 0,
  category: "Life" as const,
}

export const ALL_MEMBERSHIP_OPTIONS = [...MEMBERSHIP_OPTIONS, FELLOWSHIP_MEMBERSHIP]

export function getMembershipFee(type: RegistrationMembershipType): number {
  return ALL_MEMBERSHIP_OPTIONS.find((o) => o.value === type)?.fee ?? 0
}

export function getMembershipLabel(type: RegistrationMembershipType): string {
  return ALL_MEMBERSHIP_OPTIONS.find((o) => o.value === type)?.label ?? type
}

export function getMembershipShortLabel(
  type: RegistrationMembershipType | string
): string {
  switch (type) {
    case "lifetime":
      return "Lifetime"
    case "ordinary":
      return "Ordinary"
    case "student":
      return "Student"
    case "organisation":
      return "Organisation"
    case "fellowship":
      return "Fellowship"
    default:
      return type
  }
}

export function isLifetimeMembership(type: RegistrationMembershipType): boolean {
  return type === "lifetime"
}

export function isNonExpiringMembership(type: RegistrationMembershipType): boolean {
  return type === "lifetime" || type === "fellowship"
}

export function getRenewableMembershipOptions() {
  return MEMBERSHIP_OPTIONS.filter((o) => o.category === "Annual")
}

export function getRegistrationMembershipOptions() {
  return MEMBERSHIP_OPTIONS.filter((option) => option.value !== "lifetime")
}

export function isAnnualMembership(type: RegistrationMembershipType) {
  return type === "ordinary" || type === "student" || type === "organisation"
}
