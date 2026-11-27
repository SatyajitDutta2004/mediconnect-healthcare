import express from "express";

import {
  uploadMedicalReport,
  downloadMedicalReport,
  downloadPrescriptionPDF,
} from "../controllers/fileController.js";

import upload from "../middlewareres/uploadMiddleware.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

router.post(
  "/medical-records/:recordId/upload",
  upload.single("report"),
  uploadMedicalReport,
);

router.get(
  "/prescriptions/:id/pdf",
  authorizeRoles("patient", "doctor", "admin"),
  downloadPrescriptionPDF,
);

router.get(
  "/medical-records/:recordId/download",
  authorizeRoles("patient", "doctor", "admin"),
  downloadMedicalReport,
);
export default router;
