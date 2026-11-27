import express from "express";

import {
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getAllNotifications,
} from "../controllers/notificationController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// Patient, doctor and admin can view their own notifications
router.get("/my", getMyNotifications);

// Mark all as read
router.patch("/read-all", markAllNotificationsAsRead);

// Mark one as read
router.patch("/:id/read", markNotificationAsRead);

// Delete one notification
router.delete("/:id", deleteNotification);

// Admin: view all notifications
router.get("/admin/all", authorizeRoles("admin"), getAllNotifications);

export default router;
