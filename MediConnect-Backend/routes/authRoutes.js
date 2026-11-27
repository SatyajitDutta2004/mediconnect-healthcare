import express from "express";
import {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  updateCurrentUser,
  changePassword,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerificationEmail,
} from "../controllers/authController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";

import { authLimiter } from "../middlewareres/rateLimitMiddleware.js";

import {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
  changePasswordValidator,
} from "../validators/authValidator.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";

const router = express.Router();

// Registration
router.post(
  "/register",
  authLimiter,
  registerValidator,
  validateMiddleware,
  registerUser,
);

// Login
router.post("/login", authLimiter, loginValidator, validateMiddleware, loginUser);
router.post("/verify-email/:token", authLimiter, verifyEmail);
router.post("/resend-verification", authLimiter, resendVerificationEmail);

// Logout
router.post("/logout", authMiddleware, logoutUser);

// Current user
router.get("/me", authMiddleware, getCurrentUser);
router.put("/profile", authMiddleware, updateCurrentUser);

// Change password
router.put(
  "/change-password",
  authMiddleware,
  changePasswordValidator,
  validateMiddleware,
  changePassword,
);

// Forgot password
router.post(
  "/forgot-password",
  authLimiter,
  forgotPasswordValidator,
  validateMiddleware,
  forgotPassword,
);

// Reset password
router.put(
  "/reset-password/:token",
  authLimiter,
  resetPasswordValidator,
  validateMiddleware,
  resetPassword,
);

export default router;
