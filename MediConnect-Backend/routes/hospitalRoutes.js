import express from "express";

import {
  createHospital,
  getAllHospitals,
  getHospitalById,
  updateHospital,
  deactivateHospital,
  assignDoctorToHospital,
} from "../controllers/hospitalController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import {
  createHospitalValidator,
  updateHospitalValidator,
} from "../validators/hospitalValidator.js";

const router = express.Router();

// Public routes
router.get("/", getAllHospitals);
router.get("/:id", getHospitalById);

// Admin routes
router.post(
  "/",
  authMiddleware,
  authorizeRoles("admin"),
  createHospitalValidator,
  validateMiddleware,
  createHospital,
);

router.put(
  "/assign-doctor",
  authMiddleware,
  authorizeRoles("admin"),
  assignDoctorToHospital,
);

router.patch(
  "/:id/deactivate",
  authMiddleware,
  authorizeRoles("admin"),
  deactivateHospital,
);

router.put(
  "/:id",
  authMiddleware,
  authorizeRoles("admin"),
  updateHospitalValidator,
  validateMiddleware,
  updateHospital,
);

export default router;
