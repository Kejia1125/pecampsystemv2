const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

async function main() {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://localhost:27017/membershipManagement"
  );
  const col = mongoose.connection.db.collection("membershipapplications");
  const hash = await bcrypt.hash("member123", 12);
  const result = await col.updateOne(
    { icPassport: "900101011234" },
    {
      $set: {
        paymentStatus: "verified",
        approvalStatus: "approved",
        accountActive: true,
        passwordHash: hash,
        paymentVerifiedDate: new Date(),
        approvalDate: new Date(),
      },
    }
  );
  console.log("Updated:", result.modifiedCount);
  const user = await col.findOne(
    { icPassport: "900101011234" },
    {
      projection: {
        fullName: 1,
        icPassport: 1,
        paymentStatus: 1,
        approvalStatus: 1,
        accountActive: 1,
      },
    }
  );
  console.log(user);
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
