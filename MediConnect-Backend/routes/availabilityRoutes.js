import express from "express";

import {
  createAvailability,
  getMyAvailability,
  getDoctorAvailability,
  blockAvailability,
  unblockAvailability,
} from "../controllers/availabilityController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

// Public: View available slots for a doctor
router.get("/doctor/:doctorId", getDoctorAvailability);

// Doctor: View own schedule
router.get("/my", authMiddleware, authorizeRoles("doctor"), getMyAvailability);

// Doctor: Create availability
router.post(
  "/",
  authMiddleware,
  authorizeRoles("doctor", "admin"),
  createAvailability,
);

// Doctor: Block a slot
router.patch(
  "/:id/block",
  authMiddleware,
  authorizeRoles("doctor"),
  blockAvailability,
);

// Doctor: Unblock a slot
router.patch(
  "/:id/unblock",
  authMiddleware,
  authorizeRoles("doctor"),
  unblockAvailability,
);

export default router;
