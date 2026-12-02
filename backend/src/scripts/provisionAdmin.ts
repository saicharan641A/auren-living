import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { z } from "zod";
import { BCRYPT_SALT_ROUNDS } from "../config/auth.js";
import { connectDB } from "../config/db.js";
import { UserModel } from "../modules/auth/user.model.js";

const emailSchema = z.string().trim().toLowerCase().email();
const passwordSchema = z
  .string()
  .min(12, "ADMIN_PASSWORD must be at least 12 characters")
  .max(128)
  .refine((val) => /[A-Za-z]/.test(val) && /\d/.test(val), {
    message: "ADMIN_PASSWORD must contain at least one letter and one number",
  });

async function run(): Promise<void> {
  const hasFlagConfirm = process.argv.includes("--confirm");
  const hasEnvConfirm =
    process.env.ADMIN_PROVISION_CONFIRM?.trim() === "YES_PROVISION_ADMIN";

  if (!hasFlagConfirm && !hasEnvConfirm) {
    console.error(
      "Aborted: explicit confirmation is required (--confirm or ADMIN_PROVISION_CONFIRM=YES_PROVISION_ADMIN)."
    );
    process.exit(1);
  }

  const parsedEmail = emailSchema.safeParse(process.env.ADMIN_EMAIL);
  if (!parsedEmail.success) {
    console.error("Aborted: valid ADMIN_EMAIL environment variable is required.");
    process.exit(1);
  }
  const email = parsedEmail.data;

  await connectDB();

  try {
    const existing = await UserModel.findOne({ email });

    if (existing) {
      if (existing.role === "admin") {
        console.log(`Admin account already exists for ${email}; no changes made.`);
        return;
      }

      existing.role = "admin";
      existing.isActive = true;
      await existing.save();
      console.log(`Promoted existing account ${email} to admin.`);
      return;
    }

    const parsedPassword = passwordSchema.safeParse(process.env.ADMIN_PASSWORD);
    if (!parsedPassword.success) {
      console.error(
        `Aborted: ${parsedPassword.error.issues[0]?.message || "Invalid ADMIN_PASSWORD"}`
      );
      process.exitCode = 1;
      return;
    }

    const firstName = process.env.ADMIN_FIRST_NAME?.trim() || "Admin";
    const lastName = process.env.ADMIN_LAST_NAME?.trim() || "User";
    const passwordHash = await bcrypt.hash(parsedPassword.data, BCRYPT_SALT_ROUNDS);

    await UserModel.create({
      firstName,
      lastName,
      email,
      passwordHash,
      role: "admin",
      isActive: true,
    });

    console.log(`Created new admin account for ${email}.`);
  } finally {
    await mongoose.disconnect();
  }
}

run().catch((error: unknown) => {
  console.error(
    "Admin provisioning failed:",
    error instanceof Error ? error.message : "Unknown error"
  );
  process.exit(1);
});
