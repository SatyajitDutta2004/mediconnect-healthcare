import express from "express";

import {
  bookAppointment,
  createAppointmentByAdmin,
  getMyAppointments,
  getDoctorAppointments,
  getAppointmentById,
  cancelAppointment,
  rescheduleAppointment,
  updateAppointmentStatus,
  getAllAppointments,
  cancelAppointmentByAdmin,
} from "../controllers/appointmentController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import {
  bookAppointmentValidator,
  adminBookAppointmentValidator,
  rescheduleAppointmentValidator,
} from "../validators/appointmentValidator.js";

const router = express.Router();

// All appointment routes require login.
router.use(authMiddleware);

// Patient routes
router.post(
  "/",
  authorizeRoles("patient"),
  bookAppointmentValidator,
  validateMiddleware,
  bookAppointment,
);
router.get("/my", authorizeRoles("patient"), getMyAppointments);
router.patch("/:id/cancel", authorizeRoles("patient"), cancelAppointment);
router.patch(
  "/:id/reschedule",
  authorizeRoles("patient"),
  rescheduleAppointmentValidator,
  validateMiddleware,
  rescheduleAppointment,
);

// Doctor routes
router.get("/doctor/my", authorizeRoles("doctor"), getDoctorAppointments);
router.patch("/:id/status", authorizeRoles("doctor"), updateAppointmentStatus);

// Admin route
router.post(
  "/admin",
  authorizeRoles("admin"),
  adminBookAppointmentValidator,
  validateMiddleware,
  createAppointmentByAdmin,
);
router.get("/admin/all", authorizeRoles("admin"), getAllAppointments);
router.patch("/admin/:id/cancel", authorizeRoles("admin"), cancelAppointmentByAdmin);

// Patient, doctor or admin can request details.
// The controller checks ownership.
router.get(
  "/:id",
  authorizeRoles("patient", "doctor", "admin"),
  getAppointmentById,
);

export default router;
