import { mkdir, readFile, writeFile } from "fs/promises"
import path from "path"
import { connectDB } from "@/lib/mongodb"
import { StoredFileModel } from "@/lib/models/stored-file"

function toBuffer(data: unknown) {
  if (!data) return null
  if (Buffer.isBuffer(data)) return data
  if (data instanceof Uint8Array) return Buffer.from(data)
  if (typeof data === "object" && data !== null && "buffer" in data) {
    const value = (data as { buffer: ArrayBuffer | Uint8Array }).buffer
    return Buffer.from(value instanceof Uint8Array ? value : new Uint8Array(value))
  }
  return null
}

function diskPath(key: string) {
  return path.join(process.cwd(), "uploads", key)
}

export async function saveStoredFile(input: {
  key: string
  filename: string
  mimeType: string
  originalName?: string
  data: Buffer
}) {
  await connectDB()
  await StoredFileModel.findOneAndUpdate(
    { key: input.key },
    {
      $set: {
        key: input.key,
        filename: input.filename,
        mimeType: input.mimeType,
        originalName: input.originalName,
        size: input.data.length,
        data: input.data,
      },
    },
    { upsert: true, new: true }
  )

  try {
    const filePath = diskPath(input.key)
    await mkdir(path.dirname(filePath), { recursive: true })
    await writeFile(filePath, input.data)
  } catch {
    // Vercel and other serverless hosts use a read-only filesystem.
  }
}

export async function readStoredFile(key: string) {
  await connectDB()
  const stored = await StoredFileModel.findOne({ key }).lean()
  const storedBuffer = toBuffer(stored?.data)
  if (stored && storedBuffer) {
    return {
      data: storedBuffer,
      mimeType: stored.mimeType,
      filename: stored.filename,
      originalName: stored.originalName,
    }
  }

  try {
    const data = await readFile(diskPath(key))
    return {
      data,
      mimeType: undefined,
      filename: path.basename(key),
      originalName: undefined,
    }
  } catch {
    return null
  }
}
