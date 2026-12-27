import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { AnnouncementModel } from "@/lib/models/announcement"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { getSession, normalizeIcPassport } from "@/lib/auth"
import {
  expireElevatedAnnouncementPriorities,
  isAnnouncementVisibleToMember,
  serializeAnnouncement,
} from "@/lib/announcement-utils"
import { compareAnnouncementsForDisplay } from "@/lib/announcement-display"
import { publishDueImportantAnnouncements } from "@/lib/announcement-email"

export async function GET() {
  try {
    const session = await getSession()
    if (!session || session.role !== "member") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await connectDB()
    await publishDueImportantAnnouncements()
    await expireElevatedAnnouncementPriorities()

    const ic = normalizeIcPassport(session.icPassport)
    const member = await MembershipApplicationModel.findOne({
      $or: [{ icPassport: session.icPassport }, { icPassport: ic }],
    }).lean()

    const announcements = await AnnouncementModel.find().lean()

    const visible = announcements
      .filter((doc) =>
        isAnnouncementVisibleToMember(doc, member ?? undefined)
      )
      .map((doc) => serializeAnnouncement(doc))
      .sort(compareAnnouncementsForDisplay)

    return NextResponse.json({ announcements: visible })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load announcements"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
