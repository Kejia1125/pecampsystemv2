const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnv();

const announcementSchema = new mongoose.Schema(
  {
    announcementId: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    priority: {
      type: String,
      enum: ["normal", "important", "urgent"],
      default: "normal",
    },
    author: { type: String, default: "Admin" },
    pinned: { type: Boolean, default: false },
    category: { type: String, default: "General" },
    target: {
      type: String,
      enum: ["all", "active", "pending", "volunteers", "speakers"],
      default: "all",
    },
    status: {
      type: String,
      enum: ["draft", "published", "scheduled"],
      default: "published",
    },
    publishDate: String,
  },
  { timestamps: true }
);

const Announcement =
  mongoose.models.Announcement ||
  mongoose.model("Announcement", announcementSchema);

const announcements = [
  {
    announcementId: "ANN-SEED-001",
    title: "Annual Membership Renewal Notice",
    content:
      "Dear members, please remember to renew your membership before the end of the year to continue enjoying exclusive benefits and access to all PECAMP resources.",
    priority: "important",
    author: "Admin Team",
    pinned: true,
    category: "Membership",
    target: "all",
    status: "published",
  },
  {
    announcementId: "ANN-SEED-002",
    title: "New Online Learning Platform Launch",
    content:
      "We are excited to announce the launch of our new online learning platform. Access hundreds of courses and earn CPD credits from anywhere.",
    priority: "normal",
    author: "Education Committee",
    pinned: false,
    category: "Education",
    target: "active",
    status: "published",
  },
  {
    announcementId: "ANN-SEED-003",
    title: "Holiday Office Hours",
    content:
      "Please note that our office will have reduced hours during the holiday season. Emergency support will remain available.",
    priority: "normal",
    author: "Admin Team",
    pinned: false,
    category: "General",
    target: "all",
    status: "published",
  },
  {
    announcementId: "ANN-SEED-004",
    title: "Urgent: System Maintenance This Weekend",
    content:
      "Our member portal will be undergoing scheduled maintenance this Saturday from 2 AM to 6 AM. Please plan accordingly.",
    priority: "urgent",
    author: "IT Department",
    pinned: true,
    category: "Technical",
    target: "all",
    status: "published",
  },
];

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set in .env.local");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");

  await Announcement.deleteMany({});
  await Announcement.insertMany(announcements);
  console.log(`Inserted ${announcements.length} announcements`);

  await mongoose.disconnect();
  console.log("Announcement seed complete");
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
