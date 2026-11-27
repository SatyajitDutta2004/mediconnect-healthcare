import jwt from "jsonwebtoken";
import User from "../models/User.js";
import asyncHandler from "../utils/asyncHandler.js";

const authMiddleware = asyncHandler(async (req, res, next) => {
  let token;

  // First check Authorization header
  const authorization = req.headers.authorization;
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    token = authorization.slice(7).trim();
  }

  // Otherwise check HTTP-only cookie
  if (!token && req.cookies?.token) {
    token = req.cookies.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please login.",
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired token. Please login again.",
      });
    }

    throw error;
  }

  const user = await User.findById(decoded.id);

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "User no longer exists",
    });
  }

  if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
    return res.status(401).json({
      success: false,
      message: "Your session has expired. Please login again.",
    });
  }

  const activeRole = decoded.activeRole || user.role;
  if (!user.getRoles().includes(activeRole)) {
    return res.status(401).json({
      success: false,
      message: "Your session role is no longer available. Please login again.",
    });
  }

  if (activeRole === "admin") {
    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (!configuredAdminEmail || user.email !== configuredAdminEmail) {
      return res.status(403).json({
        success: false,
        message: "Administrator access is not available for this account.",
      });
    }
  }

  if (!user.isActive) {
    return res.status(403).json({
      success: false,
      message: "Your account has been deactivated",
    });
  }

  req.user = user;
  req.activeRole = activeRole;

  next();
});

export default authMiddleware;
