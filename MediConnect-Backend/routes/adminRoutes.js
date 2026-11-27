import express from "express";

import {
  getRecentAppointments,
  getRecentPayments,
  getPendingDoctors,
  updateDoctorApproval,
  getUsers,
  updateUserStatus,
  createManagedUser,
} from "../controllers/adminController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import { managedUserValidator } from "../validators/doctorValidator.js";

const router = express.Router();

router.use(authMiddleware);
router.use(authorizeRoles("admin"));

router.get("/recent-appointments", getRecentAppointments);
router.get("/recent-payments", getRecentPayments);
router.get("/doctors/pending", getPendingDoctors);
router.get("/users", getUsers);
router.post("/users", managedUserValidator, validateMiddleware, createManagedUser);
router.patch("/users/:userId/status", updateUserStatus);

router.patch("/doctors/:doctorId/approval", updateDoctorApproval);

export default router;
