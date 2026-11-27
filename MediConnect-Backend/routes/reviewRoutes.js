import express from "express";

import {
  createReview,
  getDoctorReviews,
  getMyReviews,
  updateReview,
  deleteReview,
  moderateReview,
  getAllReviews,
} from "../controllers/reviewController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";

const router = express.Router();

router.get("/doctor/:doctorId", getDoctorReviews);

router.use(authMiddleware);

router.post("/", authorizeRoles("patient"), createReview);
router.get("/my", authorizeRoles("patient"), getMyReviews);
router.put("/:id", authorizeRoles("patient"), updateReview);
router.delete("/:id", authorizeRoles("patient"), deleteReview);

router.get("/admin/all", authorizeRoles("admin"), getAllReviews);
router.patch("/admin/:id/moderate", authorizeRoles("admin"), moderateReview);

export default router;
