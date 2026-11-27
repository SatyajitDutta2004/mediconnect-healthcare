import express from "express";

import {
  getPatientProfile,
  updatePatientProfile,
} from "../controllers/patientController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import { updatePatientValidator } from "../validators/patientValidator.js";

const router = express.Router();

// Patient profile
router.get(
  "/profile",
  authMiddleware,
  authorizeRoles("patient"),
  getPatientProfile,
);

router.put(
  "/profile",
  authMiddleware,
  authorizeRoles("patient"),
  updatePatientValidator,
  validateMiddleware,
  updatePatientProfile,
);

export default router;
