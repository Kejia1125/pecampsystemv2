import { connectDB } from "@/lib/mongodb"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { computeMemberExpiryDate } from "@/lib/member-profile"
import { isNonExpiringMembership } from "@/lib/membership-config"
import {
  sendMembershipExpiryEmail,
  sendMembershipRenewalReminderEmail,
  trySendEmail,
} from "@/lib/email"

const THREE_DAY_REMINDER_DAYS = 3
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000

let reminderTimer: ReturnType<typeof setInterval> | null = null
let reminderRunning = false

function sameDay(a?: Date | null, b?: Date | null) {
  if (!a || !b) return false
  return localDateKey(a) === localDateKey(b)
}

function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function calendarDaysUntil(expiryDate: Date, now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const end = new Date(
    expiryDate.getFullYear(),
    expiryDate.getMonth(),
    expiryDate.getDate()
  )
  return Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
}

function formatExpiryDate(expiryDate: Date) {
  return expiryDate.toLocaleDateString("en-MY", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

export async function sendMembershipRenewalReminders() {
  if (reminderRunning) return { sent: 0, skipped: 0 }
  reminderRunning = true

  try {
    await connectDB()
    const members = await MembershipApplicationModel.find({
      approvalStatus: "approved",
      paymentStatus: "verified",
      accountActive: true,
    })

    let sent = 0
    let skipped = 0

    for (const member of members) {
      if (isNonExpiringMembership(member.membershipType) || !member.email) {
        skipped += 1
        continue
      }

      const expiryDate = computeMemberExpiryDate(
        member.membershipType,
        member.approvalDate
      )
      if (!expiryDate) {
        skipped += 1
        continue
      }

      const daysUntilExpiry = calendarDaysUntil(expiryDate)
      let memberSent = false

      if (
        daysUntilExpiry >= 1 &&
        daysUntilExpiry <= THREE_DAY_REMINDER_DAYS &&
        !sameDay(member.renewalReminderExpiry, expiryDate)
      ) {
        const delivered = await trySendEmail(
          () =>
            sendMembershipRenewalReminderEmail({
              to: member.email,
              fullName: member.fullName,
              expiryDate: formatExpiryDate(expiryDate),
              daysRemaining: daysUntilExpiry,
            }),
          `renewal reminder for ${member.email}`
        )

        if (delivered) {
          member.renewalReminderExpiry = expiryDate
          memberSent = true
        }
      }

      if (
        daysUntilExpiry === 0 &&
        !sameDay(member.expiryNoticeExpiry, expiryDate)
      ) {
        const delivered = await trySendEmail(
          () =>
            sendMembershipExpiryEmail({
              to: member.email,
              fullName: member.fullName,
              expiryDate: formatExpiryDate(expiryDate),
            }),
          `expiry notice for ${member.email}`
        )

        if (delivered) {
          member.expiryNoticeExpiry = expiryDate
          memberSent = true
        }
      }

      if (memberSent) {
        await member.save()
        sent += 1
      } else {
        skipped += 1
      }
    }

    return { sent, skipped }
  } finally {
    reminderRunning = false
  }
}

export function startMembershipReminderScheduler() {
  if (reminderTimer) return

  void sendMembershipRenewalReminders().catch((error) => {
    console.error("[Email] Failed to run membership reminder check", error)
  })

  reminderTimer = setInterval(() => {
    void sendMembershipRenewalReminders().catch((error) => {
      console.error("[Email] Failed to run membership reminder check", error)
    })
  }, CHECK_INTERVAL_MS)
}
