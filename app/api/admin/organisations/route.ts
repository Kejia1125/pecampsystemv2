import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { denyUnlessAdmin } from "@/lib/admin-auth"
import { OrganisationReviewModel } from "@/lib/models/organisation-review"
import {
  addApprovedOrganisation,
  listApprovedOrganisations,
  removeApprovedOrganisation,
} from "@/lib/organisation"

export async function GET() {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    await connectDB()

    const [organisations, reviews] = await Promise.all([
      listApprovedOrganisations(),
      OrganisationReviewModel.find().sort({ createdAt: -1 }).lean(),
    ])

    const pendingReviews = reviews
      .filter((review) => review.status === "pending")
      .map((review) => ({
        id: review._id.toString(),
        submittedName: review.submittedName,
        memberName: review.memberName,
        memberIc: review.memberIc,
        applicationId: review.applicationId,
        source: review.source,
        status: review.status,
        createdAt: review.createdAt,
      }))

    return NextResponse.json({
      organisations,
      pendingReviews,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to load organisations"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const name = body.name?.toString() ?? ""
    if (!name.trim()) {
      return NextResponse.json(
        { error: "Organisation name is required" },
        { status: 400 }
      )
    }

    await connectDB()
    const organisation = await addApprovedOrganisation(name)
    return NextResponse.json({
      success: true,
      name: organisation.name,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to add organisation"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  try {
    const denied = await denyUnlessAdmin()
    if (denied) return denied

    const body = await request.json()
    const name = body.name?.toString() ?? ""
    if (!name.trim()) {
      return NextResponse.json(
        { error: "Organisation name is required" },
        { status: 400 }
      )
    }

    await connectDB()
    const organisation = await removeApprovedOrganisation(name)
    return NextResponse.json({
      success: true,
      name: organisation.name,
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to remove organisation"
    const status = message === "Organisation not found" ? 404 : 500
    return NextResponse.json({ error: message }, { status })
  }
}
