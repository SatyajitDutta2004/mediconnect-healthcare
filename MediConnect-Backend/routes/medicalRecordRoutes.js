import express from "express";

import {
  createMedicalRecord,
  getMyMedicalRecords,
  getPatientMedicalRecords,
  getMedicalRecordById,
  getAllMedicalRecords,
} from "../controllers/medicalRecordController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

// All medical record routes require authentication.
router.use(authMiddleware);

// Doctor creates a medical record.
router.post("/", authorizeRoles("doctor"), createMedicalRecord);

// Patient views their own records.
router.get("/my", authorizeRoles("patient"), getMyMedicalRecords);

// Doctor views records they created for a particular patient.
router.get(
  "/patient/:patientId",
  authorizeRoles("doctor"),
  getPatientMedicalRecords,
);

// Admin views all records.
router.get("/admin/all", authorizeRoles("admin"), getAllMedicalRecords);

// Patient, doctor or admin views a single record.
// The controller checks ownership.
router.get(
  "/:id",
  authorizeRoles("patient", "doctor", "admin"),
  getMedicalRecordById,
);

export default router;
