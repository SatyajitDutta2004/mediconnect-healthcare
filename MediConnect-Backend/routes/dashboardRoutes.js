import express from "express";
import { getAuditLogs, getDashboardStats } from "../controllers/dashboardController.js";
import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware, authorizeRoles("admin"));
router.get("/", getDashboardStats);
router.get("/audit-logs", getAuditLogs);

export default router;