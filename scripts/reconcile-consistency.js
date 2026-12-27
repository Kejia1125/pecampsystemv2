const { MongoClient } = require("mongodb")

async function reconcileCounts(db) {
  const events = await db.collection("events").find({}).project({ eventId: 1 }).toArray()
  let eventFixes = 0
  for (const event of events) {
    const registered = await db.collection("eventregistrations").countDocuments({
      eventId: event.eventId,
      status: "registered",
    })
    const result = await db.collection("events").updateOne(
      { eventId: event.eventId, registered: { $ne: registered } },
      { $set: { registered } }
    )
    eventFixes += result.modifiedCount
  }

  const threads = await db.collection("forumthreads").find({}).toArray()
  const threadIds = new Set(threads.map((thread) => thread.threadId))
  const replies = await db.collection("forumreplies").find({}).toArray()
  const orphanReplyIds = replies
    .filter((reply) => !threadIds.has(reply.threadId))
    .map((reply) => reply.replyId)
  let orphanDeletes = 0
  if (orphanReplyIds.length) {
    const deleted = await db.collection("forumreplies").deleteMany({
      replyId: { $in: orphanReplyIds },
    })
    orphanDeletes = deleted.deletedCount
  }

  let threadFixes = 0
  let replyFixes = 0
  for (const thread of threads) {
    const threadReplies = await db.collection("forumreplies").find({ threadId: thread.threadId }).toArray()
    const likedBy = thread.likedBy || []
    const result = await db.collection("forumthreads").updateOne(
      { threadId: thread.threadId },
      { $set: { replyCount: threadReplies.length, likes: likedBy.length } }
    )
    threadFixes += result.modifiedCount
    for (const reply of threadReplies) {
      const replyResult = await db.collection("forumreplies").updateOne(
        { replyId: reply.replyId },
        { $set: { likes: (reply.likedBy || []).length } }
      )
      replyFixes += replyResult.modifiedCount
    }
  }

  const categories = await db.collection("forumcategories").find({}).toArray()
  let categoryFixes = 0
  for (const category of categories) {
    const postCount = await db.collection("forumthreads").countDocuments({
      categoryId: category.categoryId,
      status: { $ne: "hidden" },
    })
    const result = await db.collection("forumcategories").updateOne(
      { categoryId: category.categoryId, postCount: { $ne: postCount } },
      { $set: { postCount } }
    )
    categoryFixes += result.modifiedCount
  }

  return {
    events: events.length,
    eventFixes,
    threads: threads.length,
    threadFixes,
    replyFixes,
    orphanDeletes,
    categoryFixes,
  }
}

async function main() {
  const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/membershipManagement"
  const client = new MongoClient(uri)
  await client.connect()
  const db = client.db()
  const summary = await reconcileCounts(db)
  const counts = {
    members: await db.collection("membershipapplications").countDocuments({}),
    approvedMembers: await db.collection("membershipapplications").countDocuments({
      approvalStatus: "approved",
    }),
    events: await db.collection("events").countDocuments({}),
    registrations: await db.collection("eventregistrations").countDocuments({
      status: "registered",
    }),
    announcements: await db.collection("announcements").countDocuments({}),
    forumThreads: await db.collection("forumthreads").countDocuments({}),
  }
  console.log(JSON.stringify({ summary, counts }, null, 2))
  await client.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
