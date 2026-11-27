import express from "express";

import {
  createPaymentOrder,
  verifyPayment,
  getMyPayments,
  getAllPayments,
} from "../controllers/paymentController.js";

import authMiddleware from "../middlewareres/authMiddleware.js";
import authorizeRoles from "../middlewareres/roleMiddleware.js";
import validateMiddleware from "../middlewareres/validateMiddleware.js";
import { body } from "express-validator";

const router = express.Router();

router.use(authMiddleware);

router.post(
  "/create-order",
  authorizeRoles("patient"),
  body("appointmentId").isMongoId().withMessage("A valid appointment ID is required"),
  validateMiddleware,
  createPaymentOrder,
);

router.post(
  "/verify",
  authorizeRoles("patient"),
  body("razorpay_order_id").isString().notEmpty(),
  body("razorpay_payment_id").isString().notEmpty(),
  body("razorpay_signature").isString().isLength({ min: 64, max: 64 }),
  validateMiddleware,
  verifyPayment,
);

router.get("/my", authorizeRoles("patient"), getMyPayments);

router.get("/admin/all", authorizeRoles("admin"), getAllPayments);

export default router;
