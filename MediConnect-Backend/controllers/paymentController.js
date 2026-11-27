import asyncHandler from "../utils/asyncHandler.js";
import {
  createAppointmentPaymentOrder,
  verifyAppointmentPayment,
} from "../services/paymentService.js";
import Payment from "../models/Payment.js";
import Patient from "../models/Patient.js";

// CREATE RAZORPAY ORDER
export const createPaymentOrder = asyncHandler(async (req, res) => {
  const { appointmentId } = req.body;

  const result = await createAppointmentPaymentOrder({
    userId: req.user._id,
    appointmentId,
  });

  res.status(201).json({
    success: true,
    message: "Payment order created",
    ...result,
  });
});

// VERIFY PAYMENT
export const verifyPayment = asyncHandler(async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } =
    req.body;

  const payment = await verifyAppointmentPayment({
    userId: req.user._id,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  });

  res.status(200).json({
    success: true,
    message: "Payment verified successfully",
    payment,
  });
});

// PATIENT: GET MY PAYMENTS
export const getMyPayments = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ user: req.user._id });

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  const payments = await Payment.find({ patient: patient._id })
    .populate("doctor", "specialization consultationFee")
    .populate("appointment")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    total: payments.length,
    payments,
  });
});

// ADMIN: GET ALL PAYMENTS
export const getAllPayments = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

  const [payments, total] = await Promise.all([
    Payment.find()
      .populate("patient", "user")
      .populate("doctor", "specialization")
      .populate("appointment")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Payment.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    payments,
  });
});
