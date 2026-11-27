import crypto from "crypto";

import User from "../models/User.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";

import generateToken from "../utils/generateToken.js";
import asyncHandler from "../utils/asyncHandler.js";
import createTransporter from "../config/email.js";
import ApiError from "../utils/ApiError.js";
import { getFrontendUrl } from "../config/frontendUrl.js";

// Cookie configuration
const getCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  maxAge: Number(process.env.COOKIE_EXPIRE || 7) * 24 * 60 * 60 * 1000,
  path: "/",
});

const isEmailVerificationConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
    process.env.SMTP_PORT &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS,
  );

const sendVerificationEmail = async (user) => {
  const verificationToken = crypto.randomBytes(32).toString("hex");
  user.emailVerificationToken = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");
  user.emailVerificationExpire = new Date(Date.now() + 24 * 60 * 60 * 1000);
  await user.save();

  const verificationUrl = `${getFrontendUrl()}/verify-email/${verificationToken}`;
  await createTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: user.email,
    subject: "Verify your MediConnect email",
    html: `<p>Verify your email address to activate your account.</p><p><a href="${verificationUrl}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
  });
};

// Send token in response and cookie
const sendTokenResponse = (user, statusCode, message, res, activeRole = user.role) => {
  const token = generateToken(user._id, user.tokenVersion, activeRole);

  res.cookie("token", token, getCookieOptions());

  res.status(statusCode).json({
    success: true,
    message,
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      profileImage: user.profileImage || "",
      role: activeRole,
      roles: user.getRoles(),
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
    },
  });
};

// ==========================================
// REGISTER USER
// ==========================================

export const registerUser = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    phone,
    password,
    role = "patient",
    specialization,
    qualification,
    experience,
    consultationFee,
    licenseNumber,
  } = req.body;

  // Public registration cannot create admins
  if (!["patient", "doctor"].includes(role)) {
    return res.status(400).json({
      success: false,
      message: "Invalid registration role",
    });
  }

  if (!isEmailVerificationConfigured()) {
    throw new ApiError(
      503,
      "Email verification is not configured. Please contact support before creating an account.",
    );
  }

  // Check existing user
  const existingUser = await User.findOne({ email });

  if (existingUser) {
    if (existingUser.emailVerificationRequired && !existingUser.isEmailVerified) {
      try {
        await sendVerificationEmail(existingUser);
      } catch (error) {
        console.error("Registration verification email retry failed:", error.message);
        throw new ApiError(
          503,
          "Your account already exists, but we couldn't send the verification email. Use Resend verification to try again.",
        );
      }

      return res.status(200).json({
        success: true,
        message: "Your account already exists. A new verification email has been sent.",
      });
    }

    return res.status(409).json({
      success: false,
      message: "Email is already registered",
    });
  }

  // Check doctor license
  if (role === "doctor") {
    const existingLicense = await Doctor.findOne({
      licenseNumber,
    });

    if (existingLicense) {
      return res.status(409).json({
        success: false,
        message: "Doctor license number already exists",
      });
    }
  }

  let user;

  try {
    // Create account
    user = await User.create({
      name,
      email,
      phone,
      password,
      role,
      roles: [role],
      emailVerificationRequired: true,
    });

    // Create patient profile
    if (role === "patient") {
      await Patient.create({
        user: user._id,
      });
    }

    // Create doctor profile
    if (role === "doctor") {
      await Doctor.create({
        user: user._id,
        specialization,
        qualification,
        experience,
        consultationFee,
        licenseNumber,
        approvalStatus: "pending",
        isApproved: false,
      });
    }
  } catch (error) {
    // Remove incomplete account if profile creation fails
    if (user) {
      await Promise.all([
        Patient.deleteOne({ user: user._id }),
        Doctor.deleteOne({ user: user._id }),
        User.deleteOne({ _id: user._id }),
      ]);
    }

    throw error;
  }

  try {
    await sendVerificationEmail(user);
  } catch (error) {
    console.error("Registration verification email failed:", error.message);
    throw new ApiError(
      503,
      "Your account was created, but we couldn't send the verification email. Use Resend verification to try again.",
    );
  }

  return res.status(201).json({
    success: true,
    message:
      role === "doctor"
        ? "Doctor registered. Verify your email; admin approval is also required."
        : "Registration successful. Check your email to verify your account.",
  });
});

// ==========================================
// LOGIN USER
// ==========================================

export const loginUser = asyncHandler(async (req, res) => {
  const { email, password, expectedRole } = req.body;

  if (expectedRole && !["patient", "doctor", "admin"].includes(expectedRole)) {
    return res.status(400).json({
      success: false,
      message: "Choose a valid account type.",
    });
  }

  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      message: "Your account is deactivated",
    });
  }

  if (user.emailVerificationRequired && !user.isEmailVerified) {
    return res.status(403).json({
      success: false,
      message: "Verify your email address before signing in.",
    });
  }

  const isPasswordCorrect = await user.comparePassword(password);

  if (!isPasswordCorrect) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  const activeRole = expectedRole || user.role;

  if (activeRole === "admin") {
    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!configuredAdminEmail) {
      throw new ApiError(503, "Administrator sign-in is not configured.");
    }
    if (user.email !== configuredAdminEmail) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const availableRoles = user.getRoles();
    if (
      user.role === "patient" &&
      availableRoles.every((role) => role === "patient") &&
      !availableRoles.includes("admin")
    ) {
      user.roles = [...new Set([...availableRoles, "admin"])];
      await user.save();
    }
  }

  const availableRoles = user.getRoles();
  if (expectedRole && !availableRoles.includes(expectedRole)) {
    return res.status(403).json({
      success: false,
      message: `This account has ${availableRoles.join(" and ")} access. Choose a matching sign-in type.`,
    });
  }

  if (activeRole === "doctor") {
    const doctor = await Doctor.findOne({ user: user._id }).select("isApproved approvalStatus rejectionReason");
    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Doctor profile is incomplete. Contact an administrator.",
      });
    }
    if (!doctor.isApproved || doctor.approvalStatus !== "approved") {
      return res.status(403).json({
        success: false,
        message: doctor.approvalStatus === "rejected"
          ? `Doctor account approval was rejected. ${doctor.rejectionReason || "Contact an administrator."}`
          : "Doctor account is awaiting administrator approval.",
      });
    }
  }

  sendTokenResponse(user, 200, "Login successful", res, activeRole);
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const tokenHash = crypto
    .createHash("sha256")
    .update(req.params.token)
    .digest("hex");
  const user = await User.findOne({
    emailVerificationToken: tokenHash,
    emailVerificationExpire: { $gt: new Date() },
  }).select("+emailVerificationToken +emailVerificationExpire");

  if (!user) {
    return res.status(400).json({
      success: false,
      message: "Email verification link is invalid or expired.",
    });
  }

  user.isEmailVerified = true;
  user.emailVerificationRequired = false;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpire = undefined;
  await user.save();

  return res.status(200).json({
    success: true,
    message: "Email verified. You can now sign in.",
  });
});

export const resendVerificationEmail = asyncHandler(async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (!email) {
    return res.status(400).json({ success: false, message: "Email address is required." });
  }

  if (!isEmailVerificationConfigured()) {
    throw new ApiError(503, "Email delivery is not configured. Please contact support.");
  }

  const user = await User.findOne({ email }).select("+emailVerificationToken +emailVerificationExpire");
  if (!user || !user.emailVerificationRequired || user.isEmailVerified) {
    return res.status(200).json({
      success: true,
      message: "If the account needs verification, a new link will be sent.",
    });
  }

  try {
    await sendVerificationEmail(user);
  } catch (error) {
    console.error("Verification email resend failed:", error.message);
    throw new ApiError(503, "Unable to send the verification email. Please try again later.");
  }

  return res.status(200).json({
    success: true,
    message: "If the account needs verification, a new link will be sent.",
  });
});

// ==========================================
// LOGOUT USER
// ==========================================

export const logoutUser = asyncHandler(async (req, res) => {
  res.clearCookie("token", {
    ...getCookieOptions(),
    maxAge: undefined,
  });

  res.status(200).json({
    success: true,
    message: "Logout successful",
  });
});

// ==========================================
// GET CURRENT USER
// ==========================================

export const getCurrentUser = asyncHandler(async (req, res) => {
  let profile = null;

  if (req.activeRole === "patient") {
    profile = await Patient.findOne({
      user: req.user._id,
    });
  }

  if (req.activeRole === "doctor") {
    profile = await Doctor.findOne({
      user: req.user._id,
    });
  }

  res.status(200).json({
    success: true,
    message: "User details fetched successfully",
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      profileImage: req.user.profileImage || profile?.profileImage || "",
      role: req.activeRole,
      roles: req.user.getRoles(),
      isActive: req.user.isActive,
      isEmailVerified: req.user.isEmailVerified,
    },
    profile,
  });
});

export const updateCurrentUser = asyncHandler(async (req, res) => {
  const { name, phone, profileImage } = req.body;

  if (
    name !== undefined &&
    (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80)
  ) {
    return res.status(400).json({
      success: false,
      message: "Name must contain 2 to 80 characters.",
    });
  }

  if (
    phone !== undefined &&
    (typeof phone !== "string" ||
      (phone.trim() !== "" && !/^[0-9+()\-\s]{7,20}$/.test(phone.trim())))
  ) {
    return res.status(400).json({
      success: false,
      message: "Please enter a valid phone number.",
    });
  }

  if (
    profileImage !== undefined &&
    (typeof profileImage !== "string" ||
      profileImage.length > 2048 ||
      (profileImage.trim() !== "" && !/^https?:\/\/\S+$/i.test(profileImage.trim())))
  ) {
    return res.status(400).json({
      success: false,
      message: "Profile image must be a valid HTTP or HTTPS image URL.",
    });
  }

  if (name !== undefined) req.user.name = name.trim();
  if (phone !== undefined) req.user.phone = phone.trim();
  if (profileImage !== undefined) req.user.profileImage = profileImage.trim();
  await req.user.save();

  return res.status(200).json({
    success: true,
    message: "Profile updated successfully.",
    user: {
      id: req.user._id,
      name: req.user.name,
      email: req.user.email,
      phone: req.user.phone,
      profileImage: req.user.profileImage || "",
      role: req.activeRole,
      roles: req.user.getRoles(),
      isActive: req.user.isActive,
      isEmailVerified: req.user.isEmailVerified,
    },
  });
});

// ==========================================
// CHANGE PASSWORD
// ==========================================

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select("+password");

  const isCorrect = await user.comparePassword(currentPassword);

  if (!isCorrect) {
    return res.status(400).json({
      success: false,
      message: "Current password is incorrect",
    });
  }

  if (currentPassword === newPassword) {
    return res.status(400).json({
      success: false,
      message: "New password must be different",
    });
  }

  user.password = newPassword;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;

  await user.save();

  sendTokenResponse(user, 200, "Password changed successfully", res, req.activeRole);
});

// ==========================================
// FORGOT PASSWORD
// ==========================================

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email });

  // Same response whether account exists or not
  const response = {
    success: true,
    message: "If an account exists, password reset instructions will be sent.",
  };

  if (!user) {
    return res.status(200).json(response);
  }

  const resetToken = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  user.resetPasswordToken = hashedToken;

  user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;

  await user.save({ validateBeforeSave: false });

  try {
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
      throw new Error("Email service is not configured");
    }

    const transporter = createTransporter();

    const resetUrl = `${getFrontendUrl()}/reset-password/${resetToken}`;

    await transporter.sendMail({
      from: process.env.SMTP_USER,
      to: user.email,
      subject: "MediConnect Password Reset",
      html: `
                <h2>Password Reset</h2>
                <p>You requested to reset your password.</p>
                <p>This link expires in 15 minutes.</p>
                <a href="${resetUrl}">Reset Password</a>
            `,
    });
  } catch (error) {
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;

    await user.save({ validateBeforeSave: false });

    throw new Error("Unable to send password reset email");
  }

  res.status(200).json(response);
});

// ==========================================
// RESET PASSWORD
// ==========================================

export const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;

  const { password } = req.body;

  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  const user = await User.findOne({
    resetPasswordToken: hashedToken,
    resetPasswordExpire: { $gt: Date.now() },
  }).select("+resetPasswordToken +resetPasswordExpire");

  if (!user) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired password reset token",
    });
  }

  user.password = password;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;

  user.resetPasswordToken = undefined;

  user.resetPasswordExpire = undefined;

  await user.save();

  sendTokenResponse(user, 200, "Password reset successfully", res, user.role);
});
