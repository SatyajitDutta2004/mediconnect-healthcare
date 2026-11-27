import User from "../models/User.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Hospital from "../models/Hospital.js";
import Department from "../models/Department.js";
import Appointment from "../models/Appointment.js";
import Payment from "../models/Payment.js";
import Review from "../models/Review.js";
import MedicalRecord from "../models/MedicalRecord.js";
import Prescription from "../models/Prescription.js";
import Consultation from "../models/Consultation.js";
import AuditLog from "../models/AuditLog.js";
import asyncHandler from "../utils/asyncHandler.js";

export const getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalPatients,
    totalDoctors,
    approvedDoctors,
    pendingDoctors,
    totalHospitals,
    totalDepartments,
    totalAppointments,
    pendingAppointments,
    confirmedAppointments,
    completedAppointments,
    cancelledAppointments,
    totalPayments,
    paidPayments,
    totalReviews,
    totalMedicalRecords,
    totalPrescriptions,
    totalConsultations,
    recentAppointments,
  ] = await Promise.all([
    User.countDocuments(),
    Patient.countDocuments(),
    Doctor.countDocuments(),
    Doctor.countDocuments({ approvalStatus: "approved" }),
    Doctor.countDocuments({ approvalStatus: "pending" }),
    Hospital.countDocuments({ isActive: true }),
    Department.countDocuments({ isActive: true }),
    Appointment.countDocuments(),
    Appointment.countDocuments({ status: "pending" }),
    Appointment.countDocuments({ status: "confirmed" }),
    Appointment.countDocuments({ status: "completed" }),
    Appointment.countDocuments({ status: "cancelled" }),
    Payment.countDocuments(),
    Payment.countDocuments({ status: "paid" }),
    Review.countDocuments(),
    MedicalRecord.countDocuments(),
    Prescription.countDocuments(),
    Consultation.countDocuments(),
    Appointment.find()
      .populate({ path: "patient", populate: { path: "user", select: "name" } })
      .populate({ path: "doctor", populate: { path: "user", select: "name" } })
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  const [revenueResult] = await Payment.aggregate([
    { $match: { status: "paid" } },
    { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
  ]);

  res.status(200).json({
    success: true,
    dashboard: {
      users: { total: totalUsers, patients: totalPatients, doctors: totalDoctors },
      doctors: { approved: approvedDoctors, pending: pendingDoctors },
      hospitals: totalHospitals,
      departments: totalDepartments,
      appointments: {
        total: totalAppointments,
        pending: pendingAppointments,
        confirmed: confirmedAppointments,
        completed: completedAppointments,
        cancelled: cancelledAppointments,
      },
      payments: {
        total: totalPayments,
        successful: paidPayments,
        totalRevenue: revenueResult?.totalRevenue || 0,
        currency: "INR",
      },
      reviews: totalReviews,
      medicalRecords: totalMedicalRecords,
      prescriptions: totalPrescriptions,
      consultations: totalConsultations,
      recentAppointments,
    },
  });
});

export const getAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const [logs, total] = await Promise.all([
    AuditLog.find()
      .populate("actor", "name email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    AuditLog.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    logs,
  });
});