export const MEMBER_SEARCH_PLACEHOLDER =
  "Search by name, IC, member ID, membership number, or institution"

export type MemberSearchFields = {
  name?: string | null
  icPassport?: string | null
  memberId?: string | null
  membershipNumber?: string | null
  applicationId?: string | null
  certificateNumber?: string | null
  institution?: string | null
  company?: string | null
}

function compact(value: string) {
  return value.toLowerCase().replace(/[\s-]/g, "")
}

export function matchesSearchQuery(
  query: string,
  values: Array<string | null | undefined>
) {
  const normalized = query.trim().toLowerCase()
  if (!normalized) return true

  const compactQuery = compact(normalized)

  return values.some((value) => {
    if (!value) return false
    const text = String(value).toLowerCase()
    if (text.includes(normalized)) return true
    return compactQuery.length > 0 && compact(text).includes(compactQuery)
  })
}

export function memberSearchValues(fields: MemberSearchFields) {
  return [
    fields.name,
    fields.icPassport,
    fields.memberId,
    fields.membershipNumber,
    fields.applicationId,
    fields.certificateNumber,
    fields.institution,
    fields.company,
  ]
}

export function matchesMemberSearch(
  query: string,
  fields: MemberSearchFields,
  extra: Array<string | null | undefined> = []
) {
  return matchesSearchQuery(query, [...memberSearchValues(fields), ...extra])
}
