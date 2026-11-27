import mongoose from "mongoose";
import Doctor from "../models/Doctor.js";
import User from "../models/User.js";
import Hospital from "../models/Hospital.js";
import Department from "../models/Department.js";
import asyncHandler from "../utils/asyncHandler.js";

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET: View logged-in doctor's profile
export const getDoctorProfile = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({
    user: req.user._id,
  }).populate("user", "name email phone role");

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor profile not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Doctor profile fetched successfully",
    doctor,
  });
});

// PUT: Update logged-in doctor's professional profile
export const updateDoctorProfile = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({
    user: req.user._id,
  });

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor profile not found",
    });
  }

  const {
    specialization,
    qualification,
    experience,
    consultationFee,
    biography,
    languages,
    profileImage,
  } = req.body;

  if (specialization !== undefined) doctor.specialization = specialization;
  if (qualification !== undefined) doctor.qualification = qualification;
  if (experience !== undefined) doctor.experience = experience;
  if (consultationFee !== undefined) doctor.consultationFee = consultationFee;
  if (biography !== undefined) doctor.biography = biography;
  if (languages !== undefined) doctor.languages = languages;
  if (profileImage !== undefined) doctor.profileImage = profileImage;

  await doctor.save();

  res.status(200).json({
    success: true,
    message: "Doctor profile updated successfully",
    doctor,
  });
});

// PATCH: Approve a doctor (Admin)
export const approveDoctor = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid doctor ID",
    });
  }

  const doctor = await Doctor.findByIdAndUpdate(
    id,
    {
      isApproved: true,
      approvalStatus: "approved",
      rejectionReason: "",
    },
    { new: true, runValidators: true },
  );

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Doctor approved successfully",
    doctor,
  });
});

// GET: List approved doctors
export const getAllDoctors = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));

  const filter = {
    isApproved: true,
    approvalStatus: "approved",
  };

  const conditions = [];
  if (req.query.specialization) {
    conditions.push({
      specialization: {
        $regex: escapeRegex(String(req.query.specialization).trim()),
        $options: "i",
      },
    });
  }
  const search = String(req.query.search || "").trim().slice(0, 100);
  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    const [userIds, hospitalIds, departmentIds] = await Promise.all([
      User.find({ name: regex, role: "doctor" }).distinct("_id"),
      Hospital.find({ name: regex, isActive: true }).distinct("_id"),
      Department.find({ name: regex, isActive: true }).distinct("_id"),
    ]);
    conditions.push({
      $or: [
        { specialization: regex },
        { user: { $in: userIds } },
        { hospital: { $in: hospitalIds } },
        { department: { $in: departmentIds } },
      ],
    });
  }
  if (conditions.length) filter.$and = conditions;

  const doctors = await Doctor.find(filter)
    .populate("user", "name email phone")
    .populate("hospital", "name address")
    .populate("department", "name")
    .select("-licenseNumber")
    .skip((page - 1) * limit)
    .limit(limit)
    .sort({ averageRating: -1 });

  const total = await Doctor.countDocuments(filter);

  res.status(200).json({
    success: true,
    message: "Doctors fetched successfully",
    total,
    page,
    pages: Math.ceil(total / limit),
    doctors,
  });
});

// GET: View one approved doctor's details
export const getDoctorById = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({
    _id: req.params.id,
    isApproved: true,
    approvalStatus: "approved",
  })
    .populate("user", "name email phone")
    .populate("hospital", "name address")
    .populate("department", "name")
    .select("-licenseNumber");

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Approved doctor not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Doctor details fetched successfully",
    doctor,
  });
});
