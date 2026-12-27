const { MongoClient } = require("mongodb")

async function main() {
  const client = new MongoClient("mongodb://localhost:27017")
  await client.connect()
  const db = client.db("membershipManagement")
  const rows = await db.collection("membershipapplications").find({
    email: { $regex: /^testing2@gmail\.com$/i },
  }).project({
    applicationId: 1,
    memberId: 1,
    fullName: 1,
    email: 1,
    approvalStatus: 1,
    paymentStatus: 1,
    membershipType: 1,
    accountActive: 1,
    applicationDate: 1,
    approvalDate: 1,
  }).toArray()

  const payments = await db.collection("paymenttransactions").find({}).project({
    transactionId: 1,
    applicationId: 1,
    renewalId: 1,
    status: 1,
    amount: 1,
    type: 1,
  }).toArray()

  const applicationIds = new Set(
    (await db.collection("membershipapplications").find({}).project({ applicationId: 1 }).toArray()).map((row) => row.applicationId)
  )
  const renewalIds = new Set(
    (await db.collection("membershiprenewals").find({}).project({ renewalId: 1 }).toArray()).map((row) => row.renewalId)
  )

  console.log(JSON.stringify({
    duplicateEmailRecords: rows,
    paymentCount: payments.length,
    paymentsMissingApplication: payments.filter((row) => row.applicationId && !applicationIds.has(row.applicationId)).map((row) => row.transactionId),
    paymentsMissingRenewal: payments.filter((row) => row.renewalId && !renewalIds.has(row.renewalId)).map((row) => row.transactionId),
    emptyCollections: {
      members: await db.collection("members").countDocuments(),
      membership: await db.collection("membership").countDocuments(),
    },
  }, null, 2))
  await client.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
