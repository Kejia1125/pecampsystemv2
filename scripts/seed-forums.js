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

const categorySchema = new mongoose.Schema(
  {
    categoryId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    icon: { type: String, default: "MessageCircle" },
    postCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const threadSchema = new mongoose.Schema(
  {
    threadId: { type: String, required: true, unique: true },
    categoryId: { type: String, required: true },
    categoryName: { type: String, required: true },
    title: { type: String, required: true },
    content: { type: String, required: true },
    authorIcPassport: { type: String, required: true },
    authorName: { type: String, required: true },
    likes: { type: Number, default: 0 },
    likedBy: { type: [String], default: [] },
    views: { type: Number, default: 0 },
    replyCount: { type: Number, default: 0 },
    isPinned: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["active", "hidden", "flagged"],
      default: "active",
    },
  },
  { timestamps: true }
);

const replySchema = new mongoose.Schema(
  {
    replyId: { type: String, required: true, unique: true },
    threadId: { type: String, required: true },
    content: { type: String, required: true },
    authorIcPassport: { type: String, required: true },
    authorName: { type: String, required: true },
    likes: { type: Number, default: 0 },
    likedBy: { type: [String], default: [] },
  },
  { timestamps: true }
);

const ForumCategory =
  mongoose.models.ForumCategory ||
  mongoose.model("ForumCategory", categorySchema);
const ForumThread =
  mongoose.models.ForumThread || mongoose.model("ForumThread", threadSchema);
const ForumReply =
  mongoose.models.ForumReply || mongoose.model("ForumReply", replySchema);

const categories = [
  {
    categoryId: "FC-GENERAL",
    name: "General Discussion",
    description: "Open discussions about the profession",
    icon: "MessageCircle",
  },
  {
    categoryId: "FC-TECHNICAL",
    name: "Technical Questions",
    description: "Get help with technical challenges",
    icon: "HelpCircle",
  },
  {
    categoryId: "FC-CAREER",
    name: "Career Advice",
    description: "Share and receive career guidance",
    icon: "Briefcase",
  },
  {
    categoryId: "FC-EVENTS",
    name: "Events & Meetups",
    description: "Coordinate gatherings and events",
    icon: "Calendar",
  },
  {
    categoryId: "FC-RESOURCES",
    name: "Resources",
    description: "Share useful tools, links, and materials",
    icon: "FileText",
  },
];

const threads = [
  {
    threadId: "FT-SEED-001",
    categoryId: "FC-TECHNICAL",
    categoryName: "Technical Questions",
    title: "Best practices for sustainable building design?",
    content:
      "I am working on a new commercial project and want to incorporate sustainable design principles. What are some best practices you have implemented?",
    authorIcPassport: "900101011234",
    authorName: "Admin User",
    likes: 24,
    views: 156,
    replyCount: 2,
    isPinned: false,
    isLocked: false,
  },
  {
    threadId: "FT-SEED-002",
    categoryId: "FC-CAREER",
    categoryName: "Career Advice",
    title: "Preparing for the PE Exam - Tips?",
    content:
      "I am planning to take the PE exam next spring. Any advice from those who have passed recently?",
    authorIcPassport: "061005020588",
    authorName: "Test Member",
    likes: 45,
    views: 289,
    replyCount: 1,
    isPinned: true,
    isLocked: false,
  },
  {
    threadId: "FT-SEED-003",
    categoryId: "FC-GENERAL",
    categoryName: "General Discussion",
    title: "Welcome to the PECAMP member forums",
    content:
      "This is our community space to ask questions, share knowledge, and connect with fellow members. Introduce yourself below!",
    authorIcPassport: "900101011234",
    authorName: "Admin User",
    likes: 12,
    views: 98,
    replyCount: 0,
    isPinned: true,
    isLocked: false,
  },
];

const replies = [
  {
    replyId: "FR-seed-r1",
    threadId: "FT-SEED-001",
    content: "Consider passive solar design and natural ventilation.",
    authorIcPassport: "061005020588",
    authorName: "Test Member",
    likes: 5,
  },
  {
    replyId: "FR-seed-r2",
    threadId: "FT-SEED-001",
    content: "LEED certification guidelines are a great starting point.",
    authorIcPassport: "900101011234",
    authorName: "Admin User",
    likes: 3,
  },
  {
    replyId: "FR-seed-r3",
    threadId: "FT-SEED-002",
    content: "Start with the NCEES practice exam to identify weak areas.",
    authorIcPassport: "900101011234",
    authorName: "Admin User",
    likes: 8,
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

  await ForumReply.deleteMany({});
  await ForumThread.deleteMany({});
  await ForumCategory.deleteMany({});
  console.log("Cleared existing forum data");

  await ForumCategory.insertMany(
    categories.map((c) => ({ ...c, postCount: 0, isActive: true }))
  );
  console.log(`Inserted ${categories.length} categories`);

  await ForumThread.insertMany(threads);
  console.log(`Inserted ${threads.length} threads`);

  await ForumReply.insertMany(replies);
  console.log(`Inserted ${replies.length} replies`);

  for (const category of categories) {
    const count = threads.filter((t) => t.categoryId === category.categoryId).length;
    await ForumCategory.updateOne({ categoryId: category.categoryId }, { postCount: count });
  }
  console.log("Updated category post counts");

  await mongoose.disconnect();
  console.log("Forum seed complete");
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
