import express from "express";

import {
  createConsultation,
  getMyConsultations,
  getDoctorConsultations,
  getConsultationById,
  startConsultation,
  completeConsultation,
  cancelConsultation,
  getAllConsultations,
} from "../controllers/consultationController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// Doctor creates a consultation.
router.post("/", authorizeRoles("doctor"), createConsultation);

// Patient views their consultations.
router.get("/my", authorizeRoles("patient"), getMyConsultations);

// Doctor views their consultations.
router.get("/doctor/my", authorizeRoles("doctor"), getDoctorConsultations);

// Admin views all consultations.
router.get("/admin/all", authorizeRoles("admin"), getAllConsultations);

// Doctor starts a consultation.
router.patch("/:id/start", authorizeRoles("doctor"), startConsultation);

// Doctor completes a consultation.
router.patch("/:id/complete", authorizeRoles("doctor"), completeConsultation);

// Doctor cancels a scheduled consultation.
router.patch("/:id/cancel", authorizeRoles("doctor"), cancelConsultation);

// Patient, doctor or admin can view details.
// Ownership is checked inside the controller.
router.get(
  "/:id",
  authorizeRoles("patient", "doctor", "admin"),
  getConsultationById,
);

export default router;
