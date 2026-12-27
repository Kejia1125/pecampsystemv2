const mongoose = require("mongoose");

const eventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    date: { type: String, required: true },
    endDate: { type: String, required: true },
    time: { type: String, required: true },
    endTime: String,
    location: { type: String, required: true },
    type: {
      type: String,
      enum: ["workshop", "seminar", "conference", "webinar", "social"],
      required: true,
    },
    status: {
      type: String,
      enum: ["upcoming", "ongoing", "completed", "cancelled"],
      default: "upcoming",
    },
    capacity: { type: Number, required: true },
    registered: { type: Number, default: 0 },
    speakers: [
      {
        speakerId: String,
        name: String,
        title: String,
        bio: String,
        avatar: String,
      },
    ],
    recruitSpeakers: { type: Boolean, default: false },
    recruitVolunteers: { type: Boolean, default: false },
    image: String,
  },
  { timestamps: true }
);

const Event =
  mongoose.models.Event || mongoose.model("Event", eventSchema);

const seedEvents = [
  {
    eventId: "EVT-20261215-CONF",
    title: "Annual Engineering Conference 2026",
    description:
      "Join us for our flagship annual conference featuring industry leaders and cutting-edge research presentations.",
    date: "2026-12-15",
    endDate: "2026-12-17",
    time: "09:00 AM",
    endTime: "05:00 PM",
    location: "Kuala Lumpur Convention Centre",
    type: "conference",
    status: "upcoming",
    capacity: 500,
    registered: 42,
    speakers: [
      {
        speakerId: "sp-001",
        name: "Dr. Jane Smith",
        title: "Chief Engineer",
        bio: "Expert in sustainable infrastructure",
      },
      {
        speakerId: "sp-002",
        name: "Prof. John Davis",
        title: "University Professor",
        bio: "Renowned researcher in structural engineering",
      },
    ],
    recruitSpeakers: true,
    recruitVolunteers: true,
  },
  {
    eventId: "EVT-20260705-WS",
    title: "Professional Development Workshop",
    description:
      "Hands-on workshop covering the latest industry standards and best practices.",
    date: "2026-07-05",
    endDate: "2026-07-05",
    time: "02:00 PM",
    endTime: "05:00 PM",
    location: "Virtual (Zoom)",
    type: "workshop",
    status: "upcoming",
    capacity: 100,
    registered: 28,
    speakers: [],
    recruitSpeakers: false,
    recruitVolunteers: true,
  },
  {
    eventId: "EVT-20260520-SOC",
    title: "Networking Social Event",
    description: "Connect with fellow members in a relaxed environment.",
    date: "2026-05-20",
    endDate: "2026-05-20",
    time: "06:00 PM",
    endTime: "09:00 PM",
    location: "The Grand Hotel, Kuala Lumpur",
    type: "social",
    status: "completed",
    capacity: 80,
    registered: 65,
    speakers: [],
    recruitSpeakers: false,
    recruitVolunteers: false,
  },
  {
    eventId: "EVT-20260820-SEM",
    title: "Technical Seminar: AI in Engineering",
    description:
      "Explore how artificial intelligence is transforming the engineering industry.",
    date: "2026-08-20",
    endDate: "2026-08-20",
    time: "10:00 AM",
    endTime: "12:00 PM",
    location: "Tech Hub, Penang",
    type: "seminar",
    status: "upcoming",
    capacity: 150,
    registered: 56,
    speakers: [
      {
        speakerId: "sp-003",
        name: "Maria Garcia",
        title: "AI Research Lead",
        bio: "Pioneer in AI-driven engineering solutions",
      },
    ],
    recruitSpeakers: true,
    recruitVolunteers: false,
  },
  {
    eventId: "EVT-20260910-WEB",
    title: "Webinar: Building Code Updates 2026",
    description: "Stay compliant with upcoming building code changes.",
    date: "2026-09-10",
    endDate: "2026-09-10",
    time: "11:00 AM",
    endTime: "01:00 PM",
    location: "Virtual (Webex)",
    type: "webinar",
    status: "upcoming",
    capacity: 300,
    registered: 89,
    speakers: [],
    recruitSpeakers: false,
    recruitVolunteers: true,
  },
];

async function main() {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/membershipManagement"
  );

  await Event.deleteMany({});
  const result = await Event.insertMany(seedEvents);

  console.log(`Seeded ${result.length} events into the database.`);
  for (const event of result) {
    console.log(`  - ${event.eventId}: ${event.title}`);
  }

  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
