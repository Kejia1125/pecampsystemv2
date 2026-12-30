import { NextResponse } from "next/server"
import { requireMemberSession } from "@/lib/member-access"
import { saveProofFile } from "@/lib/upload"

export async function POST(request: Request) {
  try {
    const access = await requireMemberSession()
    if ("error" in access) return access.error

    const member = access.member
    if (member.membershipType !== "student") {
      return NextResponse.json(
        { error: "Student status proof is only available for student members" },
        { status: 400 }
      )
    }

    const formData = await request.formData()
    const file = formData.get("studentProof")
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json(
        { error: "Student status proof is required" },
        { status: 400 }
      )
    }

    const saved = await saveProofFile(file, `${member.applicationId}-student`)
    member.studentProofPath = saved.storedPath
    member.studentProofOriginalName = saved.originalName
    member.studentProofMimeType = saved.mimeType
    await member.save()

    return NextResponse.json({
      success: true,
      originalName: saved.originalName,
      viewUrl: `/api/uploads/proofs/${saved.filename}`,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update student proof"
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
