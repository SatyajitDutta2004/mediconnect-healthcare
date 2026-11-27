import crypto from "crypto";
import createRazorpayClient from "../config/payment.js";
import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import Patient from "../models/Patient.js";
import Payment from "../models/Payment.js";
import ApiError from "../utils/ApiError.js";

export const createAppointmentPaymentOrder = async ({ userId, appointmentId }) => {
  const patient = await Patient.findOne({ user: userId });
  if (!patient) throw new ApiError(404, "Patient profile not found");

  const appointment = await Appointment.findOne({
    _id: appointmentId,
    patient: patient._id,
    status: "confirmed",
  });
  if (!appointment) {
    throw new ApiError(404, "Confirmed appointment not found");
  }

  const existingPayment = await Payment.findOne({ appointment: appointment._id });
  if (existingPayment) {
    throw new ApiError(409, "Payment already initiated for this appointment");
  }

  const doctor = await Doctor.findById(appointment.doctor);
  if (!doctor || !Number.isFinite(doctor.consultationFee) || doctor.consultationFee <= 0) {
    throw new ApiError(400, "Doctor consultation fee is not configured");
  }

  const amount = Math.round(doctor.consultationFee * 100);
  const order = await createRazorpayClient().orders.create({
    amount,
    currency: "INR",
    receipt: `appt_${appointment._id}`,
    notes: { appointmentId: String(appointment._id) },
  });

  const payment = await Payment.create({
    patient: patient._id,
    doctor: doctor._id,
    appointment: appointment._id,
    amount: doctor.consultationFee,
    currency: "INR",
    razorpayOrderId: order.id,
    status: "created",
  });

  return {
    payment,
    razorpayOrder: {
      id: order.id,
      amount: order.amount,
      currency: order.currency,
    },
    keyId: process.env.RAZORPAY_KEY_ID,
  };
};

export const verifyAppointmentPayment = async ({
  userId,
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
}) => {
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    throw new ApiError(
      503,
      "Razorpay is not configured. Set RAZORPAY_KEY_SECRET to verify payments.",
    );
  }

  const patient = await Patient.findOne({ user: userId });
  if (!patient) throw new ApiError(404, "Patient profile not found");

  const payment = await Payment.findOne({
    razorpayOrderId: razorpay_order_id,
    patient: patient._id,
  });
  if (!payment) throw new ApiError(404, "Payment order not found");
  if (payment.status === "paid") {
    throw new ApiError(409, "Payment has already been verified");
  }
  if (payment.status === "refunded") {
    throw new ApiError(409, "A refunded payment cannot be verified");
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");
  const received = Buffer.from(razorpay_signature, "hex");
  const expected = Buffer.from(expectedSignature, "hex");

  if (
    received.length !== expected.length ||
    !crypto.timingSafeEqual(received, expected)
  ) {
    throw new ApiError(400, "Invalid payment signature");
  }

  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: payment._id, status: payment.status },
    {
      $set: {
        razorpayPaymentId: razorpay_payment_id,
        status: "paid",
        paidAt: new Date(),
      },
    },
    { new: true, runValidators: true },
  );

  if (!updatedPayment) {
    throw new ApiError(409, "Payment status changed while verification was in progress");
  }

  return updatedPayment;
};