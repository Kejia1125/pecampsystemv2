export type MemberActivityType =
  | "organised"
  | "attended"
  | "speaker"
  | "volunteer"
  | "forum_thread"
  | "forum_reply"
  | "message"

export type MemberActivityRecord = {
  id: string
  type: MemberActivityType
  title: string
  status: string
  date: string
  eventId?: string
}

export type MemberEngagementRecord = {
  id: string
  memberId: string | null
  name: string
  email: string
  icPassport: string
  institution: string
  certificateNumber: string | null
  membershipType: string
  eventsOrganised: number
  eventsAttended: number
  speakerCount: number
  volunteerCount: number
  forumThreads: number
  forumReplies: number
  messagesSent: number
  totalActivities: number
  activities: MemberActivityRecord[]
}

export function getMemberActivityTypeLabel(type: MemberActivityType) {
  switch (type) {
    case "organised":
      return "Organised event"
    case "attended":
      return "Attended event"
    case "speaker":
      return "Speaker"
    case "volunteer":
      return "Volunteer"
    case "forum_thread":
      return "Forum topic"
    case "forum_reply":
      return "Forum reply"
    case "message":
      return "Message"
  }
}
