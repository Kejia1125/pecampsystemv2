import path from "path"
import { saveStoredFile } from "@/lib/stored-file"

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
])

const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"])

export function isAllowedProofFile(file: File) {
  const ext = path.extname(file.name).toLowerCase()
  return ALLOWED_MIME_TYPES.has(file.type) && ALLOWED_EXTENSIONS.has(ext)
}

export async function saveProofFile(file: File, applicationId: string) {
  if (!isAllowedProofFile(file)) {
    throw new Error("Invalid file type. Accepted formats: PDF, JPG, PNG")
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("File size must be less than 5MB")
  }

  const ext = path.extname(file.name).toLowerCase()
  const filename = `${applicationId}-${Date.now()}${ext}`
  const storedPath = `proofs/${filename}`
  const buffer = Buffer.from(await file.arrayBuffer())

  await saveStoredFile({
    key: storedPath,
    filename,
    mimeType: file.type,
    originalName: file.name,
    data: buffer,
  })

  return {
    filename,
    storedPath,
    originalName: file.name,
    mimeType: file.type,
  }
}

export function getProofAbsolutePath(storedPath: string) {
  return path.join(process.cwd(), "uploads", storedPath)
}
