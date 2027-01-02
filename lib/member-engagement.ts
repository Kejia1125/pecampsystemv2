import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { EventApplicationModel } from "@/lib/models/event-application"
import { EventRegistrationModel } from "@/lib/models/event-registration"
import { EventModel } from "@/lib/models/event"
import { ForumThreadModel } from "@/lib/models/forum-thread"
import { ForumReplyModel } from "@/lib/models/forum-reply"
import { MessageModel } from "@/lib/models/message"
import { normalizeIcPassport } from "@/lib/auth"
import type {
  MemberActivityRecord,
  MemberEngagementRecord,
} from "@/lib/member-engagement-types"

export type {
  MemberActivityRecord,
  MemberActivityType,
  MemberEngagementRecord,
} from "@/lib/member-engagement-types"
export { getMemberActivityTypeLabel } from "@/lib/member-engagement-types"

function toIso(value: Date | string | undefined) {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toISOString()
}

function sameIc(left?: string | null, right?: string | null) {
  if (!left || !right) return false
  return normalizeIcPassport(left) === normalizeIcPassport(right)
}

function icMatch(icPassport?: string) {
  if (!icPassport) return undefined
  const normalized = normalizeIcPassport(icPassport)
  return { $in: [...new Set([icPassport, normalized].filter(Boolean))] }
}

export async function buildMemberEngagementRecords(icPassport?: string) {
  const icFilter = icMatch(icPassport)
  const [allMembers, eventApplications, registrations, events, threads, replies, messages] =
    await Promise.all([
      MembershipApplicationModel.find({
        approvalStatus: "approved",
        ...(icFilter ? { icPassport: icFilter } : {}),
      }).lean(),
      EventApplicationModel.find(
        icFilter ? { applicantIcPassport: icFilter } : {}
      ).lean(),
      EventRegistrationModel.find(icFilter ? { icPassport: icFilter } : {}).lean(),
      EventModel.find().lean(),
      ForumThreadModel.find(
        icFilter ? { authorIcPassport: icFilter } : {}
      ).lean(),
      ForumReplyModel.find(
        icFilter ? { authorIcPassport: icFilter } : {}
      ).lean(),
      MessageModel.find({
        fromRole: "member",
        ...(icFilter ? { fromId: icFilter } : {}),
      }).lean(),
    ])

  const members = icPassport
    ? allMembers.filter((member) => sameIc(member.icPassport, icPassport))
    : allMembers

  const eventById = new Map(events.map((event) => [event.eventId, event]))
  const eventBySourceApplicationId = new Map(
    events
      .filter((event) => event.sourceApplicationId)
      .map((event) => [event.sourceApplicationId as string, event])
  )
  const threadById = new Map(threads.map((thread) => [thread.threadId, thread]))
  const missingThreadIds = [
    ...new Set(
      replies
        .map((reply) => reply.threadId)
        .filter((threadId) => !threadById.has(threadId))
    ),
  ]
  if (missingThreadIds.length > 0) {
    const extraThreads = await ForumThreadModel.find({
      threadId: { $in: missingThreadIds },
    }).lean()
    for (const thread of extraThreads) {
      threadById.set(thread.threadId, thread)
    }
  }

  return members
    .map((member) => {
      const ic = member.icPassport
      const memberEventApps = eventApplications.filter((application) =>
        sameIc(application.applicantIcPassport, ic)
      )
      const memberRegistrations = registrations.filter((registration) =>
        sameIc(registration.icPassport, ic)
      )
      const memberThreads = threads.filter((thread) =>
        sameIc(thread.authorIcPassport, ic)
      )
      const memberReplies = replies.filter((reply) =>
        sameIc(reply.authorIcPassport, ic)
      )
      const memberMessages = messages.filter((message) =>
        sameIc(message.fromId, ic)
      )

      const activities: MemberActivityRecord[] = []

      for (const application of memberEventApps) {
        const relatedEvent =
          (application.eventId ? eventById.get(application.eventId) : undefined) ??
          eventBySourceApplicationId.get(application.applicationId)
        const activityStatus =
          relatedEvent?.status === "cancelled" ? "cancelled" : application.status
        const activityEventId = relatedEvent?.eventId ?? application.eventId

        if (application.type === "new_event") {
          activities.push({
            id: application.applicationId,
            type: "organised",
            title: relatedEvent?.title || application.proposedTitle || application.eventTitle,
            status: activityStatus,
            date: toIso(application.submittedAt),
            eventId: activityEventId,
          })
        } else if (application.type === "speaker") {
          activities.push({
            id: application.applicationId,
            type: "speaker",
            title: relatedEvent?.title || application.eventTitle,
            status: activityStatus,
            date: toIso(application.submittedAt),
            eventId: activityEventId,
          })
        } else if (application.type === "volunteer") {
          activities.push({
            id: application.applicationId,
            type: "volunteer",
            title: relatedEvent?.title || application.eventTitle,
            status: activityStatus,
            date: toIso(application.submittedAt),
            eventId: activityEventId,
          })
        }
      }

      for (const registration of memberRegistrations) {
        const event = eventById.get(registration.eventId)
        activities.push({
          id: `${registration.eventId}-${registration.icPassport}`,
          type: "attended",
          title: event?.title ?? registration.eventId,
          status: event?.status === "cancelled" ? "cancelled" : registration.status,
          date: toIso(registration.registeredAt),
          eventId: registration.eventId,
        })
      }

      for (const thread of memberThreads) {
        activities.push({
          id: thread.threadId,
          type: "forum_thread",
          title: thread.title,
          status: thread.status,
          date: toIso((thread as { createdAt?: Date }).createdAt),
        })
      }

      for (const reply of memberReplies) {
        const thread = threadById.get(reply.threadId)
        activities.push({
          id: reply.replyId,
          type: "forum_reply",
          title: thread?.title ?? "Forum reply",
          status: "posted",
          date: toIso((reply as { createdAt?: Date }).createdAt),
        })
      }

      for (const message of memberMessages) {
        activities.push({
          id: message.messageId,
          type: "message",
          title: message.subject,
          status: message.read ? "read" : "sent",
          date: toIso((message as { createdAt?: Date }).createdAt),
        })
      }

      activities.sort(
        (left, right) => new Date(right.date).getTime() - new Date(left.date).getTime()
      )

      const eventsOrganised = memberEventApps.filter(
        (application) =>
          application.type === "new_event" && application.status === "approved"
      ).length
      const eventsAttended = memberRegistrations.filter(
        (registration) => registration.status === "registered"
      ).length
      const speakerCount = memberEventApps.filter(
        (application) =>
          application.type === "speaker" && application.status === "approved"
      ).length
      const volunteerCount = memberEventApps.filter(
        (application) =>
          application.type === "volunteer" && application.status === "approved"
      ).length
      const forumThreads = memberThreads.length
      const forumReplies = memberReplies.length
      const messagesSent = memberMessages.length

      return {
        id: member._id.toString(),
        memberId: member.memberId ?? null,
        name: member.fullName,
        email: member.email,
        icPassport: ic,
        institution: member.company ?? "",
        certificateNumber: member.certificateNumber ?? null,
        membershipType: member.membershipType,
        eventsOrganised,
        eventsAttended,
        speakerCount,
        volunteerCount,
        forumThreads,
        forumReplies,
        messagesSent,
        totalActivities:
          eventsOrganised +
          eventsAttended +
          speakerCount +
          volunteerCount +
          forumThreads +
          forumReplies +
          messagesSent,
        activities,
      } satisfies MemberEngagementRecord
    })
    .sort((left, right) => {
      if (right.totalActivities !== left.totalActivities) {
        return right.totalActivities - left.totalActivities
      }
      return left.name.localeCompare(right.name)
    })
}
