import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";

const { MONGO_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const normalizedEmail = ADMIN_EMAIL?.trim().toLowerCase();

if (
  !MONGO_URI ||
  !ADMIN_NAME?.trim() ||
  !normalizedEmail ||
  !ADMIN_PASSWORD
) {
  console.error("Set MONGO_URI, ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD to bootstrap an administrator.");
  process.exitCode = 1;
} else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
  console.error("ADMIN_EMAIL must be a valid email address.");
  process.exitCode = 1;
} else if (ADMIN_PASSWORD.length < 12 || ADMIN_PASSWORD.length > 72) {
  console.error("ADMIN_PASSWORD must be between 12 and 72 characters.");
  process.exitCode = 1;
} else {
  try {
    await mongoose.connect(MONGO_URI);
    const email = normalizedEmail;
    const existing = await User.findOne({ email });

    if (existing) {
      const currentRoles = existing.getRoles();
      if (existing.role !== "patient" || currentRoles.includes("admin")) {
        throw new Error("ADMIN_EMAIL already has administrator access or belongs to a non-patient account. No account was changed.");
      }

      existing.roles = [...new Set([...currentRoles, "admin"])];
      existing.password = ADMIN_PASSWORD;
      existing.isEmailVerified = true;
      existing.emailVerificationRequired = false;
      existing.emailVerificationToken = undefined;
      existing.emailVerificationExpire = undefined;
      existing.resetPasswordToken = undefined;
      existing.resetPasswordExpire = undefined;
      existing.tokenVersion = (existing.tokenVersion ?? 0) + 1;
      await existing.save();
      console.log(`Administrator access added to the existing patient account for ${email}.`);
    } else {
      await User.create({
        name: ADMIN_NAME.trim(),
        email,
        password: ADMIN_PASSWORD,
        role: "admin",
        roles: ["admin"],
        isEmailVerified: true,
        emailVerificationRequired: false,
      });
      console.log(`Administrator created for ${email}.`);
    }

    console.log("Remove ADMIN_NAME and ADMIN_PASSWORD after use; retain ADMIN_EMAIL for administrator sign-in.");
  } catch (error) {
    console.error(`Administrator bootstrap failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
