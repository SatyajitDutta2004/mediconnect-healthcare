import express from "express";

import {
  createPrescription,
  getMyPrescriptions,
  getPatientPrescriptions,
  getPrescriptionById,
  getAllPrescriptions,
} from "../controllers/prescriptionController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import { createPrescriptionValidator } from "../validators/prescriptionValidator.js";

const router = express.Router();

// All routes require authentication.
router.use(authMiddleware);

// Doctor creates a prescription.
router.post(
  "/",
  authorizeRoles("doctor"),
  createPrescriptionValidator,
  validateMiddleware,
  createPrescription,
);

// Patient views their prescriptions.
router.get("/my", authorizeRoles("patient"), getMyPrescriptions);

// Doctor views prescriptions they created for a patient.
router.get(
  "/patient/:patientId",
  authorizeRoles("doctor"),
  getPatientPrescriptions,
);

// Admin views all prescriptions.
router.get("/admin/all", authorizeRoles("admin"), getAllPrescriptions);

// Patient, doctor or admin views one prescription.
// Ownership is checked in the controller.
router.get(
  "/:id",
  authorizeRoles("patient", "doctor", "admin"),
  getPrescriptionById,
);

export default router;
