import mongoose from "mongoose"

const uri = process.env.MONGODB_URI

if (!uri) {
  throw new Error("Missing MONGODB_URI environment variable")
}

const mongoUri = uri

interface MongooseCache {
  conn: typeof mongoose | null
  promise: Promise<typeof mongoose> | null
}

declare global {
  // eslint-disable-next-line no-var
  var mongooseCache: MongooseCache | undefined
}

const cached: MongooseCache = global.mongooseCache ?? {
  conn: null,
  promise: null,
}

if (!global.mongooseCache) {
  global.mongooseCache = cached
}

let startupReady = false
let startupPromise: Promise<void> | null = null

async function runStartupTasks() {
  const { ensureMemberIds } = await import("@/lib/member-id")
  await ensureMemberIds()
  const { ensureOrganisations } = await import("@/lib/organisation")
  await ensureOrganisations()
}

export async function connectDB() {
  if (!cached.conn) {
    if (!cached.promise) {
      cached.promise = mongoose.connect(mongoUri, {
        bufferCommands: false,
      })
    }

    cached.conn = await cached.promise
  }

  if (!startupReady) {
    if (!startupPromise) {
      startupPromise = runStartupTasks()
        .then(() => {
          startupReady = true
        })
        .catch((error) => {
          startupPromise = null
          throw error
        })
    }
    await startupPromise
  }

  return cached.conn
}
