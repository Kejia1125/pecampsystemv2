import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { MembershipApplicationModel } from "@/lib/models/membership-application"
import { OrganisationReviewModel } from "@/lib/models/organisation-review"
import {
  addApprovedOrganisation,
  normalizeOrganisationName,
} from "@/lib/organisation"

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const { id } = await params
    const body = await request.json()
    const standardizedName = normalizeOrganisationName(
      body.standardizedName?.toString() ?? ""
    )

    if (!standardizedName) {
      return NextResponse.json(
        { error: "Standardised organisation name is required" },
        { status: 400 }
      )
    }

    await connectDB()

    const review = await OrganisationReviewModel.findById(id)
    if (!review) {
      return NextResponse.json({ error: "Organisation review not found" }, { status: 404 })
    }

    if (review.status !== "pending") {
      return NextResponse.json(
        { error: "This organisation has already been reviewed" },
        { status: 409 }
      )
    }

    const organisation = await addApprovedOrganisation(standardizedName)

    const member = await MembershipApplicationModel.findById(review.memberRecordId)
    if (member) {
      member.company = organisation.name
      if (member.membershipType === "student") member.university = organisation.name
      await member.save()
    }

    review.status = "approved"
    review.standardizedName = organisation.name
    await review.save()

    return NextResponse.json({
      success: true,
      standardizedName: organisation.name,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to review organisation"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
