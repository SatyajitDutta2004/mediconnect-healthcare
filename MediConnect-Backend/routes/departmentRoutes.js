import express from "express";

import {
  createDepartment,
  getHospitalDepartments,
  getDepartmentById,
  updateDepartment,
  deactivateDepartment,
} from "../controllers/departmentController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

// Public routes
router.get("/hospital/:hospitalId", getHospitalDepartments);
router.get("/:id", getDepartmentById);

// Admin routes
router.post("/", authMiddleware, authorizeRoles("admin"), createDepartment);

router.put("/:id", authMiddleware, authorizeRoles("admin"), updateDepartment);

router.patch(
  "/:id/deactivate",
  authMiddleware,
  authorizeRoles("admin"),
  deactivateDepartment,
);

export default router;
