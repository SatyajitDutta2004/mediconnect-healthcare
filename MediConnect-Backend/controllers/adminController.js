import mongoose from "mongoose";
import User from "../models/User.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import Payment from "../models/Payment.js";
import AuditLog from "../models/AuditLog.js";

import asyncHandler from "../utils/asyncHandler.js";

// RECENT APPOINTMENTS
export const getRecentAppointments = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  const appointments = await Appointment.find()
    .populate({
      path: "patient",
      populate: { path: "user", select: "name email" },
    })
    .populate({
      path: "doctor",
      populate: { path: "user", select: "name email" },
    })
    .sort({ createdAt: -1 })
    .limit(limit);

  res.status(200).json({
    success: true,
    total: appointments.length,
    appointments,
  });
});

// RECENT PAYMENTS
export const getRecentPayments = asyncHandler(async (req, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  const payments = await Payment.find()
    .populate("patient")
    .populate("doctor")
    .sort({ createdAt: -1 })
    .limit(limit);

  res.status(200).json({
    success: true,
    total: payments.length,
    payments,
  });
});

// DOCTOR APPROVAL
export const getPendingDoctors = asyncHandler(async (req, res) => {
  const doctors = await Doctor.find({ approvalStatus: "pending" })
    .populate("user", "name email phone")
    .select("-licenseNumber")
    .sort({ createdAt: 1 });

  res.status(200).json({
    success: true,
    total: doctors.length,
    doctors,
  });
});

export const updateDoctorApproval = asyncHandler(async (req, res) => {
  const { approvalStatus, rejectionReason } = req.body;

  if (!["approved", "rejected", "pending"].includes(approvalStatus)) {
    return res.status(400).json({
      success: false,
      message: "Invalid approval status",
    });
  }

  if (approvalStatus === "rejected" && !String(rejectionReason || "").trim()) {
    return res.status(400).json({
      success: false,
      message: "Rejection reason is required",
    });
  }

  const doctor = await Doctor.findById(req.params.doctorId);

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor not found",
    });
  }

  doctor.approvalStatus = approvalStatus;
  doctor.isApproved = approvalStatus === "approved";
  doctor.rejectionReason = approvalStatus === "rejected" ? rejectionReason : "";

  await doctor.save();
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "doctor.approval.updated",
    resourceType: "doctor",
    resourceId: doctor._id,
    metadata: { approvalStatus },
    request: req,
  });

  res.status(200).json({
    success: true,
    message: "Doctor approval status updated",
    doctor,
  });
});

export const getUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const filter = {};
  const conditions = [];

  if (req.query.role) {
    if (!["patient", "doctor", "admin"].includes(req.query.role)) {
      return res.status(400).json({ success: false, message: "Invalid user role" });
    }
    conditions.push({ $or: [{ role: req.query.role }, { roles: req.query.role }] });
  }
  const search = String(req.query.search || "").trim().slice(0, 100);
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const expression = new RegExp(escapedSearch, "i");
    conditions.push({
      $or: [
        { name: expression },
        { email: expression },
        { phone: expression },
      ],
    });
  }
  if (conditions.length) filter.$and = conditions;
  if (req.query.isActive === "true") filter.isActive = true;
  if (req.query.isActive === "false") filter.isActive = false;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email phone profileImage role roles isActive isEmailVerified createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  const userIds = users.map(user => user._id);
  const [patients, doctors] = await Promise.all([
    Patient.find({ user: { $in: userIds } }).select("user profileImage"),
    Doctor.find({ user: { $in: userIds } }).select("user profileImage"),
  ]);
  const profileImages = new Map([
    ...patients.map(profile => [String(profile.user), profile.profileImage]),
    ...doctors.map(profile => [String(profile.user), profile.profileImage]),
  ]);
  const usersWithImages = users.map(user => ({
    ...user.toObject(),
    profileImage: user.profileImage || profileImages.get(String(user._id)) || "",
  }));

  res.status(200).json({
    success: true,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    users: usersWithImages,
  });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  const { isActive } = req.body;

  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ success: false, message: "Invalid user ID" });
  }
  if (typeof isActive !== "boolean") {
    return res.status(400).json({ success: false, message: "isActive must be true or false" });
  }
  if (String(req.user._id) === userId && !isActive) {
    return res.status(400).json({ success: false, message: "You cannot deactivate your own account" });
  }

  const user = await User.findById(userId);
  if (!user || user.getRoles().includes("admin")) {
    return res.status(404).json({ success: false, message: "Managed patient or doctor account not found" });
  }
  user.isActive = isActive;
  await user.save();
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "user.status.updated",
    resourceType: "user",
    resourceId: user._id,
    metadata: { isActive },
    request: req,
  });

  res.status(200).json({
    success: true,
    message: `Account ${isActive ? "activated" : "deactivated"} successfully`,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      roles: user.getRoles(),
      isActive: user.isActive,
    },
  });
});

export const createManagedUser = asyncHandler(async (req, res) => {
  const { name, email, phone = "", password, role } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();

  if (
    typeof name !== "string" ||
    name.trim().length < 2 ||
    name.trim().length > 80 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 72 ||
    !["patient", "doctor"].includes(role)
  ) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid name, email, 12–72 character password, and patient or doctor role.",
    });
  }

  const existingUser = await User.findOne({ email: normalizedEmail }).select("_id");
  if (existingUser) {
    return res.status(409).json({ success: false, message: "Email is already registered." });
  }

  let doctorData;
  if (role === "doctor") {
    const {
      specialization,
      qualification,
      experience,
      consultationFee,
      licenseNumber,
    } = req.body;
    const normalizedQualifications = Array.isArray(qualification)
      ? qualification.map(value => String(value).trim()).filter(Boolean)
      : String(qualification || "").split(",").map(value => value.trim()).filter(Boolean);
    const numericExperience = Number(experience);
    const numericFee = Number(consultationFee);

    if (
      typeof specialization !== "string" ||
      !specialization.trim() ||
      !normalizedQualifications.length ||
      !Number.isFinite(numericExperience) ||
      numericExperience < 0 ||
      !Number.isFinite(numericFee) ||
      numericFee < 0 ||
      typeof licenseNumber !== "string" ||
      !licenseNumber.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Doctor accounts require specialization, qualifications, experience, fee, and license number.",
      });
    }

    const existingLicense = await Doctor.findOne({ licenseNumber: licenseNumber.trim() }).select("_id");
    if (existingLicense) {
      return res.status(409).json({ success: false, message: "Doctor license number is already registered." });
    }

    doctorData = {
      specialization: specialization.trim(),
      qualification: normalizedQualifications,
      experience: numericExperience,
      consultationFee: numericFee,
      licenseNumber: licenseNumber.trim(),
    };
  }

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      password,
      role,
      roles: [role],
      isEmailVerified: true,
      emailVerificationRequired: false,
    });

    if (role === "patient") {
      await Patient.create({ user: user._id });
    } else {
      await Doctor.create({
        user: user._id,
        ...doctorData,
        approvalStatus: "approved",
        isApproved: true,
      });
    }
  } catch (error) {
    if (user) {
      await Promise.all([
        Patient.deleteOne({ user: user._id }),
        Doctor.deleteOne({ user: user._id }),
        User.deleteOne({ _id: user._id }),
      ]);
    }
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: "Email or doctor license number is already registered." });
    }
    throw error;
  }

  await AuditLog.recordAction({
    actor: req.user._id,
    action: "user.created",
    resourceType: role === "doctor" ? "doctor" : "user",
    resourceId: user._id,
    metadata: { role },
    request: req,
  });

  return res.status(201).json({
    success: true,
    message: `${role === "doctor" ? "Doctor" : "Patient"} account created successfully.`,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      roles: user.getRoles(),
      isActive: user.isActive,
      isEmailVerified: user.isEmailVerified,
    },
  });
});
