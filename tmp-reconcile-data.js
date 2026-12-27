const { MongoClient } = require("mongodb")
const fs = require("fs")
const path = require("path")

const ROOT = process.cwd()

function proofExists(storedPath) {
  if (!storedPath) return true
  const relative = storedPath.replace(/^\/+/, "")
  return fs.existsSync(path.join(ROOT, "uploads", relative))
}

async function main() {
  const client = new MongoClient("mongodb://localhost:27017")
  await client.connect()
  const db = client.db("membershipManagement")
  const collections = (await db.listCollections().toArray()).map((c) => c.name).sort()
  const counts = {}
  for (const name of collections) {
    counts[name] = await db.collection(name).countDocuments()
  }

  const report = {
    collections: counts,
    repairs: {},
    issues: {},
  }

  const events = await db.collection("events").find({}).project({ eventId: 1, title: 1, registered: 1 }).toArray()
  let eventCountFixes = 0
  const eventMismatches = []
  for (const event of events) {
    const registered = await db.collection("eventregistrations").countDocuments({
      eventId: event.eventId,
      status: "registered",
    })
    if ((event.registered || 0) !== registered) {
      eventMismatches.push({ eventId: event.eventId, title: event.title, stored: event.registered || 0, live: registered })
      await db.collection("events").updateOne({ eventId: event.eventId }, { $set: { registered } })
      eventCountFixes += 1
    }
  }
  report.repairs.eventRegisteredCounts = eventCountFixes
  report.issues.eventRegisteredMismatches = eventMismatches

  const eventIds = new Set(events.map((event) => event.eventId))
  const registrations = await db.collection("eventregistrations").find({}).project({ eventId: 1, status: 1 }).toArray()
  report.issues.registrationsMissingEvent = registrations.filter((row) => !eventIds.has(row.eventId)).length

  const applications = await db.collection("eventapplications").find({}).project({
    applicationId: 1,
    eventId: 1,
    type: 1,
    status: 1,
  }).toArray()
  report.issues.eventApplicationsMissingEvent = applications.filter((row) => row.eventId && !eventIds.has(row.eventId)).length

  const hosted = events.filter((event) => event.sourceApplicationId)
  const hostedEvents = await db.collection("events").find({ sourceApplicationId: { $exists: true, $nin: [null, ""] } }).project({
    eventId: 1,
    sourceApplicationId: 1,
    title: 1,
  }).toArray()
  const applicationIds = new Set(applications.map((row) => row.applicationId))
  report.issues.hostedEventsMissingApplication = hostedEvents.filter((event) => !applicationIds.has(event.sourceApplicationId)).map((event) => ({
    eventId: event.eventId,
    title: event.title,
    sourceApplicationId: event.sourceApplicationId,
  }))

  const threads = await db.collection("forumthreads").find({}).project({
    threadId: 1,
    title: 1,
    categoryId: 1,
    status: 1,
    replyCount: 1,
    likes: 1,
    likedBy: 1,
  }).toArray()
  const threadIds = new Set(threads.map((thread) => thread.threadId))
  const replies = await db.collection("forumreplies").find({}).project({
    replyId: 1,
    threadId: 1,
    likes: 1,
    likedBy: 1,
  }).toArray()
  const orphanReplyIds = replies.filter((reply) => !threadIds.has(reply.threadId)).map((reply) => reply.replyId)
  if (orphanReplyIds.length) {
    await db.collection("forumreplies").deleteMany({ replyId: { $in: orphanReplyIds } })
  }
  report.repairs.orphanForumRepliesDeleted = orphanReplyIds.length

  let threadFixes = 0
  let replyFixes = 0
  for (const thread of threads) {
    const threadReplies = replies.filter((reply) => reply.threadId === thread.threadId)
    const likedBy = thread.likedBy || []
    const nextReplyCount = threadReplies.length
    const nextLikes = likedBy.length
    if ((thread.replyCount || 0) !== nextReplyCount || (thread.likes || 0) !== nextLikes) {
      await db.collection("forumthreads").updateOne(
        { threadId: thread.threadId },
        { $set: { replyCount: nextReplyCount, likes: nextLikes } }
      )
      threadFixes += 1
    }
    for (const reply of threadReplies) {
      const replyLikes = (reply.likedBy || []).length
      if ((reply.likes || 0) !== replyLikes) {
        await db.collection("forumreplies").updateOne({ replyId: reply.replyId }, { $set: { likes: replyLikes } })
        replyFixes += 1
      }
    }
  }
  report.repairs.forumThreadCounts = threadFixes
  report.repairs.forumReplyLikes = replyFixes

  const categories = await db.collection("forumcategories").find({}).project({ categoryId: 1, name: 1, postCount: 1 }).toArray()
  let categoryFixes = 0
  for (const category of categories) {
    const postCount = await db.collection("forumthreads").countDocuments({
      categoryId: category.categoryId,
      status: { $ne: "hidden" },
    })
    if ((category.postCount || 0) !== postCount) {
      await db.collection("forumcategories").updateOne({ categoryId: category.categoryId }, { $set: { postCount } })
      categoryFixes += 1
    }
  }
  report.repairs.forumCategoryCounts = categoryFixes

  const members = await db.collection("membershipapplications").find({}).project({
    applicationId: 1,
    memberId: 1,
    fullName: 1,
    email: 1,
    approvalStatus: 1,
    paymentStatus: 1,
    membershipType: 1,
    proofOfPaymentPath: 1,
    certificateIssued: 1,
    certificateNumber: 1,
    accountActive: 1,
  }).toArray()

  report.issues.approvedMissingMemberId = members
    .filter((member) => member.approvalStatus === "approved" && !member.memberId)
    .map((member) => ({ applicationId: member.applicationId, fullName: member.fullName, email: member.email }))

  const memberIds = members.map((member) => member.memberId).filter(Boolean)
  const duplicateMemberIds = memberIds.filter((id, index) => memberIds.indexOf(id) !== index)
  report.issues.duplicateMemberIds = [...new Set(duplicateMemberIds)]

  const emails = members.map((member) => (member.email || "").toLowerCase()).filter(Boolean)
  const duplicateEmails = emails.filter((email, index) => emails.indexOf(email) !== index)
  report.issues.duplicateMemberEmails = [...new Set(duplicateEmails)]

  report.issues.missingApplicationProofs = members
    .filter((member) => member.proofOfPaymentPath && !proofExists(member.proofOfPaymentPath))
    .map((member) => ({ applicationId: member.applicationId, fullName: member.fullName, path: member.proofOfPaymentPath }))

  const renewals = await db.collection("membershiprenewals").find({}).project({
    renewalId: 1,
    memberName: 1,
    status: 1,
    proofOfPaymentPath: 1,
  }).toArray()
  report.issues.missingRenewalProofs = renewals
    .filter((renewal) => renewal.proofOfPaymentPath && !proofExists(renewal.proofOfPaymentPath))
    .map((renewal) => ({ renewalId: renewal.renewalId, memberName: renewal.memberName, path: renewal.proofOfPaymentPath }))

  const approvedActive = members.filter((member) => member.approvalStatus === "approved")
  report.summary = {
    members: members.length,
    approved: approvedActive.length,
    pending: members.filter((member) => member.approvalStatus === "pending").length,
    rejected: members.filter((member) => member.approvalStatus === "rejected").length,
    events: events.length,
    registrations: registrations.length,
    eventApplications: applications.length,
    forumThreads: threads.length,
    forumReplies: replies.length - orphanReplyIds.length,
    announcements: counts.announcements || 0,
    admins: counts.adminusers || 0,
  }

  const remainingEventMismatches = []
  const refreshedEvents = await db.collection("events").find({}).project({ eventId: 1, title: 1, registered: 1 }).toArray()
  for (const event of refreshedEvents) {
    const registered = await db.collection("eventregistrations").countDocuments({
      eventId: event.eventId,
      status: "registered",
    })
    if ((event.registered || 0) !== registered) {
      remainingEventMismatches.push({ eventId: event.eventId, title: event.title, stored: event.registered || 0, live: registered })
    }
  }
  report.issues.remainingEventRegisteredMismatches = remainingEventMismatches

  console.log(JSON.stringify(report, null, 2))
  await client.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
