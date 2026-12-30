const { MongoClient } = require("mongodb")
const bcrypt = require("bcryptjs")

const FEES = {
  lifetime: 300,
  ordinary: 150,
  student: 50,
  organisation: 300,
  fellowship: 0,
}

const DUMMY_MEMBERS = [
  {
    key: "aina",
    fullName: "Aina Sofea Rahman",
    email: "aina.sofea@dummy.pecamp.org",
    icPassport: "990214105501",
    phone: "0123456701",
    dateOfBirth: "1999-02-14",
    gender: "Female",
    occupation: "Chemical Engineering Student",
    company: "Universiti Malaya",
    membershipType: "student",
    approvalStatus: "approved",
    paymentStatus: "verified",
    accountActive: true,
    issueCertificate: true,
  },
  {
    key: "daniel",
    fullName: "Daniel Lim Wei Hong",
    email: "daniel.lim@dummy.pecamp.org",
    icPassport: "980822085502",
    phone: "0123456702",
    dateOfBirth: "1998-08-22",
    gender: "Male",
    occupation: "Process Engineering Student",
    company: "Universiti Teknologi Malaysia",
    membershipType: "student",
    approvalStatus: "approved",
    paymentStatus: "verified",
    accountActive: true,
    issueCertificate: false,
  },
  {
    key: "priya",
    fullName: "Priya Nair",
    email: "priya.nair@dummy.pecamp.org",
    icPassport: "920511105503",
    phone: "0123456703",
    dateOfBirth: "1992-05-11",
    gender: "Female",
    occupation: "Process Safety Engineer",
    company: "PETRONAS",
    membershipType: "ordinary",
    approvalStatus: "approved",
    paymentStatus: "verified",
    accountActive: true,
    issueCertificate: true,
  },
  {
    key: "hafiz",
    fullName: "Hafizuddin Azman",
    email: "hafizuddin.azman@dummy.pecamp.org",
    icPassport: "880319085504",
    phone: "0123456704",
    dateOfBirth: "1988-03-19",
    gender: "Male",
    occupation: "Plant Engineer",
    company: "Tenaga Nasional Berhad",
    membershipType: "ordinary",
    approvalStatus: "approved",
    paymentStatus: "verified",
    accountActive: true,
    issueCertificate: true,
  },
  {
    key: "mei",
    fullName: "Mei Chen Wong",
    email: "meichen.wong@dummy.pecamp.org",
    icPassport: "850707105505",
    phone: "0123456705",
    dateOfBirth: "1985-07-07",
    gender: "Female",
    occupation: "Principal Engineer",
    company: "Institution of Engineers Malaysia",
    membershipType: "lifetime",
    approvalStatus: "approved",
    paymentStatus: "verified",
    accountActive: true,
    issueCertificate: true,
  },
  {
    key: "syafiqah",
    fullName: "Syafiqah Abdullah",
    email: "syafiqah.abdullah@dummy.pecamp.org",
    icPassport: "910928085506",
    phone: "0123456706",
    dateOfBirth: "1991-09-28",
    gender: "Female",
    occupation: "Organisation Representative",
    company: "Universiti Teknologi Malaysia",
    membershipType: "organisation",
    approvalStatus: "approved",
    paymentStatus: "verified",
    accountActive: true,
    issueCertificate: true,
  },
  {
    key: "nurulain",
    fullName: "Nurul Ain Hassan",
    email: "nurulain.hassan@dummy.pecamp.org",
    icPassport: "010403105507",
    phone: "0123456707",
    dateOfBirth: "2001-04-03",
    gender: "Female",
    occupation: "Undergraduate Student",
    company: "Universiti Putra Malaysia",
    membershipType: "student",
    approvalStatus: "pending",
    paymentStatus: "pending",
    accountActive: false,
    issueCertificate: false,
  },
  {
    key: "kevin",
    fullName: "Kevin Tan Jia Hao",
    email: "kevin.tan@dummy.pecamp.org",
    icPassport: "940116085508",
    phone: "0123456708",
    dateOfBirth: "1994-01-16",
    gender: "Male",
    occupation: "Operations Engineer",
    company: "PETRONAS",
    membershipType: "ordinary",
    approvalStatus: "pending",
    paymentStatus: "pending_verification",
    accountActive: false,
    issueCertificate: false,
  },
  {
    key: "amirul",
    fullName: "Amirul Hakim Rosli",
    email: "amirul.hakim@dummy.pecamp.org",
    icPassport: "000625105509",
    phone: "0123456709",
    dateOfBirth: "2000-06-25",
    gender: "Male",
    occupation: "Undergraduate Student",
    company: "UCSI University",
    membershipType: "student",
    approvalStatus: "rejected",
    paymentStatus: "rejected",
    accountActive: false,
    issueCertificate: false,
  },
]

function prefixFor(type) {
  return { fellowship: "F", lifetime: "L", ordinary: "M", organisation: "R", student: "S" }[type]
}

function nextMemberId(existingIds, type) {
  const prefix = prefixFor(type)
  let max = 299
  for (const id of existingIds) {
    const match = String(id || "").toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`))
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `${prefix}${max + 1}`
}

function nextCertificateNumber(existingNumbers) {
  let max = 0
  for (const number of existingNumbers) {
    const match = String(number || "").match(/PECAMP-2026-M(\d+)$/)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `PECAMP-2026-M${String(max + 1).padStart(3, "0")}`
}

function dummyBackground(person) {
  if (person.membershipType === "student") {
    return {
      university: person.company,
      programmeOfStudy: person.programmeOfStudy || "Bachelor of Chemical Engineering",
      fieldOfStudy: person.fieldOfStudy || "Chemical Engineering",
    }
  }
  return {
    academicQualifications:
      person.academicQualifications || "Bachelor of Engineering (Chemical)",
    professionalBackground:
      person.professionalBackground ||
      `${person.occupation} with experience in chemical process operations.`,
    fieldOfExpertise: person.fieldOfExpertise || "Process safety and chemical engineering",
  }
}

function buildStudentProofPdf(fullName, university) {
  const text = [
    "PECAMP Student Status Proof",
    `Name: ${fullName}`,
    `University: ${university}`,
    "This dummy document confirms current student status.",
  ].join(" | ")
  const stream = `BT /F1 12 Tf 50 740 Td (${text.replace(/[()\\]/g, "")}) Tj ET`
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj",
    `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
  ]
  let pdf = "%PDF-1.1\n"
  const offsets = [0]
  for (const object of objects) {
    offsets.push(Buffer.byteLength(pdf))
    pdf += `${object}\n`
  }
  const xref = Buffer.byteLength(pdf)
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`
  return Buffer.from(pdf)
}

async function storeStudentProof(db, person, university) {
  const filename = `dummy-student-${person.key}.pdf`
  const key = `proofs/${filename}`
  const data = buildStudentProofPdf(person.fullName, university)
  await db.collection("storedfiles").updateOne(
    { key },
    {
      $set: {
        key,
        filename,
        mimeType: "application/pdf",
        originalName: `${person.fullName} student proof.pdf`,
        size: data.length,
        data,
        updatedAt: new Date(),
      },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true }
  )
  return {
    studentProofPath: key,
    studentProofOriginalName: `${person.fullName} student proof.pdf`,
    studentProofMimeType: "application/pdf",
  }
}

async function applyDummyConsistency(db, person, existing) {
  const background = dummyBackground(person)
  const update = { ...background }
  if (person.membershipType === "student") {
    const university = person.company
    update.university = university
    update.company = university
    Object.assign(update, await storeStudentProof(db, person, university))
  }
  await db.collection("membershipapplications").updateOne(
    { email: person.email },
    { $set: update }
  )
  if (person.membershipType === "student") {
    await ensureOrganisation(db, update.company)
  }
}

async function ensureOrganisation(db, name) {
  const normalizedName = name.trim().toLowerCase()
  await db.collection("organisations").updateOne(
    { normalizedName },
    { $setOnInsert: { name: name.trim(), normalizedName, createdAt: new Date(), updatedAt: new Date() } },
    { upsert: true }
  )
}

async function reconcileCounts(db) {
  const events = await db.collection("events").find({}).project({ eventId: 1 }).toArray()
  for (const event of events) {
    const registered = await db.collection("eventregistrations").countDocuments({
      eventId: event.eventId,
      status: "registered",
    })
    await db.collection("events").updateOne({ eventId: event.eventId }, { $set: { registered } })
  }

  const threads = await db.collection("forumthreads").find({}).toArray()
  const threadIds = new Set(threads.map((thread) => thread.threadId))
  const replies = await db.collection("forumreplies").find({}).toArray()
  const orphanReplyIds = replies.filter((reply) => !threadIds.has(reply.threadId)).map((reply) => reply.replyId)
  if (orphanReplyIds.length) {
    await db.collection("forumreplies").deleteMany({ replyId: { $in: orphanReplyIds } })
  }

  for (const thread of threads) {
    const threadReplies = await db.collection("forumreplies").find({ threadId: thread.threadId }).toArray()
    const likedBy = thread.likedBy || []
    await db.collection("forumthreads").updateOne(
      { threadId: thread.threadId },
      { $set: { replyCount: threadReplies.length, likes: likedBy.length } }
    )
    for (const reply of threadReplies) {
      await db.collection("forumreplies").updateOne(
        { replyId: reply.replyId },
        { $set: { likes: (reply.likedBy || []).length } }
      )
    }
  }

  const categories = await db.collection("forumcategories").find({}).toArray()
  for (const category of categories) {
    const postCount = await db.collection("forumthreads").countDocuments({
      categoryId: category.categoryId,
      status: { $ne: "hidden" },
    })
    await db.collection("forumcategories").updateOne(
      { categoryId: category.categoryId },
      { $set: { postCount } }
    )
  }
}

async function main() {
  const client = new MongoClient("mongodb://localhost:27017")
  await client.connect()
  const db = client.db("membershipManagement")
  const passwordHash = await bcrypt.hash("Member@123", 12)
  const now = new Date("2026-12-25T10:00:00+08:00")
  const approvalDate = new Date("2026-08-15T00:00:00+08:00")
  const applicationDate = new Date("2026-08-10T00:00:00+08:00")

  const created = {
    members: 0,
    events: 0,
    registrations: 0,
    applications: 0,
    threads: 0,
    replies: 0,
    announcements: 0,
    messages: 0,
  }

  const existingMembers = await db
    .collection("membershipapplications")
    .find({})
    .project({ memberId: 1, certificateNumber: 1, email: 1 })
    .toArray()
  const memberIds = existingMembers.map((member) => member.memberId).filter(Boolean)
  const certificateNumbers = existingMembers.map((member) => member.certificateNumber).filter(Boolean)
  const membersByKey = {}

  for (const person of DUMMY_MEMBERS) {
    const existing = await db.collection("membershipapplications").findOne({ email: person.email })
    if (existing) {
      await applyDummyConsistency(db, person, existing)
      membersByKey[person.key] = await db.collection("membershipapplications").findOne({ email: person.email })
      continue
    }

    const applicationId = `APP-DUMMY-${person.key.toUpperCase()}`
    const approved = person.approvalStatus === "approved"
    const memberId = approved ? nextMemberId(memberIds, person.membershipType) : undefined
    if (memberId) memberIds.push(memberId)

    const certificateIssued = approved && person.issueCertificate
    const certificateNumber = certificateIssued ? nextCertificateNumber(certificateNumbers) : undefined
    if (certificateNumber) certificateNumbers.push(certificateNumber)

    const doc = {
      applicationId,
      fullName: person.fullName,
      icPassport: person.icPassport,
      email: person.email,
      phone: person.phone,
      dateOfBirth: person.dateOfBirth,
      gender: person.gender,
      occupation: person.occupation,
      company: person.company,
      ...dummyBackground(person),
      membershipType: person.membershipType,
      passwordHash,
      mustSetPassword: false,
      applicationDate,
      approvalStatus: person.approvalStatus,
      approvalDate: approved ? approvalDate : undefined,
      paymentStatus: person.paymentStatus,
      paymentAmount: FEES[person.membershipType],
      paymentVerifiedDate: person.paymentStatus === "verified" ? approvalDate : undefined,
      paymentRejectionReason:
        person.paymentStatus === "rejected" ? "Payment proof could not be verified." : undefined,
      adminRemarks: person.approvalStatus === "rejected" ? "Application did not meet membership requirements." : undefined,
      accountActive: person.accountActive,
      certificateIssued,
      certificateNumber,
      certificateIssueDate: certificateIssued ? approvalDate : undefined,
      certificateRecipientName: certificateIssued ? person.fullName : undefined,
      certificateMemberId: certificateIssued ? memberId : undefined,
      createdAt: applicationDate,
      updatedAt: now,
    }
    if (memberId) doc.memberId = memberId

    if (person.membershipType === "student") {
      Object.assign(doc, await storeStudentProof(db, person, person.company))
    }
    const result = await db.collection("membershipapplications").insertOne(doc)
    membersByKey[person.key] = { ...doc, _id: result.insertedId }
    created.members += 1
    await ensureOrganisation(db, person.company)

    if (person.paymentStatus === "verified" || person.paymentStatus === "pending_verification") {
      await db.collection("paymenttransactions").updateOne(
        { transactionId: `TXN-DUMMY-${person.key.toUpperCase()}` },
        {
          $setOnInsert: {
            transactionId: `TXN-DUMMY-${person.key.toUpperCase()}`,
            sessionId: `SES-DUMMY-${person.key.toUpperCase()}`,
            paymentType: "registration",
            applicationId,
            applicationRef: result.insertedId,
            amount: FEES[person.membershipType],
            paymentMethod: "fpx",
            paymentStatus: person.paymentStatus === "verified" ? "paid" : "pending",
            paymentDate: person.paymentStatus === "verified" ? approvalDate : undefined,
            gatewayReference: `FPX-DUMMY-${person.key.toUpperCase()}`,
            createdAt: applicationDate,
            updatedAt: now,
          },
        },
        { upsert: true }
      )
    }

    if (approved) {
      await db.collection("membernotifications").updateOne(
        { notificationId: `NTF-DUMMY-${person.key.toUpperCase()}-APR` },
        {
          $setOnInsert: {
            notificationId: `NTF-DUMMY-${person.key.toUpperCase()}-APR`,
            icPassport: person.icPassport,
            type: "membership_approved",
            title: "Membership approved",
            message: `Your PECAMP membership has been approved. Member ID: ${memberId}.`,
            href: "/member/dashboard",
            referenceId: applicationId,
            read: true,
            createdAt: approvalDate,
            updatedAt: approvalDate,
          },
        },
        { upsert: true }
      )
    }

    if (certificateIssued) {
      await db.collection("membernotifications").updateOne(
        { notificationId: `NTF-DUMMY-${person.key.toUpperCase()}-CERT` },
        {
          $setOnInsert: {
            notificationId: `NTF-DUMMY-${person.key.toUpperCase()}-CERT`,
            icPassport: person.icPassport,
            type: "certificate_issued",
            title: "Certificate issued",
            message: `Your PECAMP membership certificate (${certificateNumber}) has been issued.`,
            href: "/member/dashboard",
            referenceId: certificateNumber,
            read: false,
            createdAt: approvalDate,
            updatedAt: approvalDate,
          },
        },
        { upsert: true }
      )
    }
  }

  for (const person of DUMMY_MEMBERS.filter((item) => item.approvalStatus === "pending")) {
    await db.collection("adminnotifications").updateOne(
      { applicationId: `APP-DUMMY-${person.key.toUpperCase()}`, type: "new_application" },
      {
        $setOnInsert: {
          type: "new_application",
          applicationId: `APP-DUMMY-${person.key.toUpperCase()}`,
          memberName: person.fullName,
          message: `${person.fullName} submitted a membership application.`,
          read: false,
          createdAt: applicationDate,
          updatedAt: applicationDate,
        },
      },
      { upsert: true }
    )
  }

  const dummyEvents = [
    {
      eventId: "EVT-DUMMY-20261108-WS",
      title: "Workshop: Incident Investigation Essentials",
      description: "A practical workshop on gathering evidence, identifying root causes, and writing investigation reports.",
      date: "2026-11-08",
      endDate: "2026-11-08",
      time: "09:00",
      endTime: "12:00",
      location: "Universiti Malaya, Kuala Lumpur",
      type: "workshop",
      status: "completed",
      capacity: 40,
      speakers: [
        {
          speakerId: "SPK-DUMMY-PRIYA",
          name: "Priya Nair",
          title: "Process Safety Engineer",
          bio: "Priya supports incident investigation and process safety reviews for operating plants.",
        },
      ],
      recruitSpeakers: false,
      recruitVolunteers: false,
      hostName: "PECAMP",
      coHosts: [],
    },
    {
      eventId: "EVT-DUMMY-20270320-WEB",
      title: "Webinar: Process Safety Culture",
      description: "A member webinar on building a reporting culture and learning from near misses.",
      date: "2027-03-20",
      endDate: "2027-03-20",
      time: "15:00",
      endTime: "17:00",
      location: "Online",
      type: "webinar",
      status: "upcoming",
      capacity: 120,
      speakers: [
        {
          speakerId: "SPK-DUMMY-HAFIZ",
          name: "Hafizuddin Azman",
          title: "Plant Engineer",
          bio: "Hafizuddin shares plant experience on safety leadership and near-miss reporting.",
        },
      ],
      recruitSpeakers: true,
      recruitVolunteers: true,
      hostName: "PECAMP",
      coHosts: [],
    },
  ]

  for (const event of dummyEvents) {
    const existing = await db.collection("events").findOne({ eventId: event.eventId })
    if (!existing) {
      await db.collection("events").insertOne({
        ...event,
        registered: 0,
        createdAt: now,
        updatedAt: now,
      })
      created.events += 1
    }
  }

  const registrationPlan = [
    ["EVT-DUMMY-20261108-WS", ["aina", "daniel", "priya", "hafiz", "mei"]],
    ["EVT-DUMMY-20270320-WEB", ["aina", "priya", "hafiz", "syafiqah"]],
    ["EVT-DUMMY-20270115-CONF", ["daniel", "priya", "mei"]],
    ["EVT-DUMMY-20270128-WS", ["aina", "hafiz"]],
    ["EVT-20261215-CONF", ["priya", "mei", "syafiqah"]],
  ]

  for (const [eventId, keys] of registrationPlan) {
    const event = await db.collection("events").findOne({ eventId })
    if (!event) continue
    for (const key of keys) {
      const member = membersByKey[key]
      if (!member || member.approvalStatus !== "approved") continue
      const result = await db.collection("eventregistrations").updateOne(
        { eventId, icPassport: member.icPassport },
        {
          $setOnInsert: {
            eventId,
            icPassport: member.icPassport,
            memberName: member.fullName,
            memberEmail: member.email,
            status: "registered",
            registeredAt: new Date("2026-12-01T09:00:00+08:00"),
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      )
      if (result.upsertedCount) created.registrations += 1
    }
  }

  const eventApplications = [
    {
      applicationId: "EAPP-DUMMY-SPEAKER-HAFIZ",
      eventId: "EVT-DUMMY-20270320-WEB",
      eventTitle: "Webinar: Process Safety Culture",
      key: "hafiz",
      type: "speaker",
      status: "approved",
      speakerTopic: "Near-miss reporting in operating plants",
      speakerBio: "Plant engineer with experience in safety leadership.",
      speakerExperience: "Eight years in plant operations and incident learning.",
    },
    {
      applicationId: "EAPP-DUMMY-SPEAKER-PRIYA",
      eventId: "EVT-DUMMY-20261108-WS",
      eventTitle: "Workshop: Incident Investigation Essentials",
      key: "priya",
      type: "speaker",
      status: "approved",
      speakerTopic: "Root cause analysis for process incidents",
      speakerBio: "Process safety engineer supporting investigation reviews.",
      speakerExperience: "Facilitated investigation workshops for operating teams.",
    },
    {
      applicationId: "EAPP-DUMMY-VOL-AINA",
      eventId: "EVT-DUMMY-20270320-WEB",
      eventTitle: "Webinar: Process Safety Culture",
      key: "aina",
      type: "volunteer",
      status: "approved",
      volunteerRole: "Registration support",
      volunteerAvailability: "Available for the full session",
      volunteerSkills: "Member registration and chat moderation",
    },
    {
      applicationId: "EAPP-DUMMY-SPEAKER-DANIEL",
      eventId: "EVT-DUMMY-20270320-WEB",
      eventTitle: "Webinar: Process Safety Culture",
      key: "daniel",
      type: "speaker",
      status: "pending",
      speakerTopic: "Student perspective on process safety culture",
      speakerBio: "Final-year process engineering student.",
      speakerExperience: "Completed an industrial training placement in operations.",
    },
    {
      applicationId: "EAPP-DUMMY-VOL-SYAFIQAH",
      eventId: "EVT-DUMMY-20270115-CONF",
      eventTitle: "PECAMP Annual Symposium 2027",
      key: "syafiqah",
      type: "volunteer",
      status: "pending",
      volunteerRole: "Usher",
      volunteerAvailability: "Available on 15 January 2027",
      volunteerSkills: "Event coordination",
    },
  ]

  for (const application of eventApplications) {
    const member = membersByKey[application.key]
    if (!member) continue
    const result = await db.collection("eventapplications").updateOne(
      { applicationId: application.applicationId },
      {
        $setOnInsert: {
          applicationId: application.applicationId,
          eventId: application.eventId,
          eventTitle: application.eventTitle,
          applicantIcPassport: member.icPassport,
          applicantName: member.fullName,
          applicantEmail: member.email,
          type: application.type,
          status: application.status,
          submittedAt: new Date("2026-12-05T11:00:00+08:00"),
          speakerTopic: application.speakerTopic,
          speakerBio: application.speakerBio,
          speakerExperience: application.speakerExperience,
          volunteerRole: application.volunteerRole,
          volunteerAvailability: application.volunteerAvailability,
          volunteerSkills: application.volunteerSkills,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    )
    if (result.upsertedCount) created.applications += 1
    if (application.status === "pending") {
      await db.collection("adminnotifications").updateOne(
        { applicationId: application.applicationId, type: "event_application" },
        {
          $setOnInsert: {
            type: "event_application",
            applicationId: application.applicationId,
            memberName: member.fullName,
            message: `${member.fullName} submitted a ${application.type} application for ${application.eventTitle}.`,
            read: false,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      )
    }
  }

  const thread = {
    threadId: "FT-DUMMY-RESOURCES-001",
    categoryId: "FC-RESOURCES",
    categoryName: "Resources",
    title: "Useful references for process safety culture",
    content: "Sharing a short list of references that helped our team start near-miss reporting. Please add any practical guides you use.",
    authorKey: "priya",
    views: 18,
    isPinned: false,
    isLocked: false,
    status: "active",
    likedByKeys: ["hafiz", "aina"],
  }
  const replies = [
    {
      replyId: "FR-DUMMY-RESOURCES-001",
      threadId: thread.threadId,
      content: "The CCPS guidelines on process safety culture are a good starting point.",
      authorKey: "hafiz",
      likedByKeys: ["priya"],
    },
    {
      replyId: "FR-DUMMY-RESOURCES-002",
      threadId: thread.threadId,
      content: "Our student chapter also uses a simple near-miss form after lab sessions.",
      authorKey: "aina",
      likedByKeys: ["priya", "daniel"],
    },
  ]

  const author = membersByKey[thread.authorKey]
  if (author) {
    const likedBy = thread.likedByKeys.map((key) => membersByKey[key]?.icPassport).filter(Boolean)
    const threadResult = await db.collection("forumthreads").updateOne(
      { threadId: thread.threadId },
      {
        $setOnInsert: {
          threadId: thread.threadId,
          categoryId: thread.categoryId,
          categoryName: thread.categoryName,
          title: thread.title,
          content: thread.content,
          authorIcPassport: author.icPassport,
          authorName: author.fullName,
          likes: likedBy.length,
          likedBy,
          views: thread.views,
          replyCount: replies.length,
          isPinned: thread.isPinned,
          isLocked: thread.isLocked,
          status: thread.status,
          createdAt: new Date("2026-12-12T09:00:00+08:00"),
          updatedAt: now,
        },
      },
      { upsert: true }
    )
    if (threadResult.upsertedCount) created.threads += 1

    for (const reply of replies) {
      const replyAuthor = membersByKey[reply.authorKey]
      if (!replyAuthor) continue
      const replyLikedBy = reply.likedByKeys.map((key) => membersByKey[key]?.icPassport).filter(Boolean)
      const replyResult = await db.collection("forumreplies").updateOne(
        { replyId: reply.replyId },
        {
          $setOnInsert: {
            replyId: reply.replyId,
            threadId: reply.threadId,
            content: reply.content,
            authorIcPassport: replyAuthor.icPassport,
            authorName: replyAuthor.fullName,
            likes: replyLikedBy.length,
            likedBy: replyLikedBy,
            createdAt: new Date("2026-12-13T10:00:00+08:00"),
            updatedAt: now,
          },
        },
        { upsert: true }
      )
      if (replyResult.upsertedCount) created.replies += 1
    }

    await db.collection("adminnotifications").updateOne(
      { applicationId: thread.threadId, type: "forum_post" },
      {
        $setOnInsert: {
          type: "forum_post",
          applicationId: thread.threadId,
          memberName: author.fullName,
          message: `${author.fullName} posted a discussion: ${thread.title}`,
          read: true,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    )
  }

  const announcementResult = await db.collection("announcements").updateOne(
    { announcementId: "ANN-DUMMY-003" },
    {
      $setOnInsert: {
        announcementId: "ANN-DUMMY-003",
        title: "Registration Open: Process Safety Culture Webinar",
        content: "Members can register for the Process Safety Culture webinar on 20 March 2027. Speaker and volunteer applications are open.",
        priority: "normal",
        author: "PECAMP Admin",
        pinned: false,
        category: "Events",
        target: "all",
        status: "published",
        publishDate: "2026-12-20",
        createdAt: now,
        updatedAt: now,
      },
    },
    { upsert: true }
  )
  if (announcementResult.upsertedCount) created.announcements += 1

  const messageAuthor = membersByKey.priya
  if (messageAuthor) {
    const messageResult = await db.collection("messages").updateOne(
      { messageId: "MSG-DUMMY-WEBINAR-001" },
      {
        $setOnInsert: {
          messageId: "MSG-DUMMY-WEBINAR-001",
          fromRole: "member",
          fromId: messageAuthor.icPassport,
          fromName: messageAuthor.fullName,
          toRole: "admin",
          toId: "admin",
          toName: "PECAMP Admin",
          subject: "Question about webinar volunteer roles",
          content: "Could you confirm whether volunteer applications for the March webinar close one week before the session?",
          read: false,
          starred: false,
          createdAt: new Date("2026-12-18T14:00:00+08:00"),
          updatedAt: now,
        },
      },
      { upsert: true }
    )
    if (messageResult.upsertedCount) created.messages += 1
    await db.collection("adminnotifications").updateOne(
      { applicationId: "MSG-DUMMY-WEBINAR-001", type: "new_message" },
      {
        $setOnInsert: {
          type: "new_message",
          applicationId: "MSG-DUMMY-WEBINAR-001",
          memberName: messageAuthor.fullName,
          message: `${messageAuthor.fullName} sent a message: Question about webinar volunteer roles`,
          read: false,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    )
  }

  await reconcileCounts(db)

  const summaryMembers = await db
    .collection("membershipapplications")
    .find({ email: /@dummy\.pecamp\.org$/ })
    .project({ fullName: 1, email: 1, memberId: 1, membershipType: 1, approvalStatus: 1, paymentStatus: 1, paymentAmount: 1, certificateIssued: 1 })
    .toArray()

  console.log(
    JSON.stringify(
      {
        created,
        dummyMembers: summaryMembers.map((member) => ({
          name: member.fullName,
          email: member.email,
          memberId: member.memberId || null,
          type: member.membershipType,
          approval: member.approvalStatus,
          payment: member.paymentStatus,
          amount: member.paymentAmount,
          certificate: member.certificateIssued,
        })),
      },
      null,
      2
    )
  )

  await client.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
