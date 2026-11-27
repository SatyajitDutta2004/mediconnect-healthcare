import express from "express";

import {
  getDoctorProfile,
  updateDoctorProfile,
  getAllDoctors,
  getDoctorById,
  approveDoctor,
} from "../controllers/doctorController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import { doctorProfileValidator } from "../validators/doctorValidator.js";

const router = express.Router();

// Public doctor directory
router.get("/", getAllDoctors);

// Public doctor details
router.get("/:id", getDoctorById);

// Logged-in doctor profile
router.get(
  "/profile/me",
  authMiddleware,
  authorizeRoles("doctor"),
  getDoctorProfile,
);

router.put(
  "/profile/me",
  authMiddleware,
  authorizeRoles("doctor"),
  doctorProfileValidator,
  validateMiddleware,
  updateDoctorProfile,
);

router.patch(
  "/:id/approve",
  authMiddleware,
  authorizeRoles("admin"),
  approveDoctor,
);

export default router;
