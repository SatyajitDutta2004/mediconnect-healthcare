import mongoose from "mongoose";
import Hospital from "../models/Hospital.js";
import Department from "../models/Department.js";
import asyncHandler from "../utils/asyncHandler.js";
import Doctor from "../models/Doctor.js";
import AuditLog from "../models/AuditLog.js";
// POST: Create a hospital (Admin)
export const createHospital = asyncHandler(async (req, res) => {
  const {
    name,
    registrationNumber,
    email,
    phone,
    website,
    address,
    description,
    facilities,
    logo,
  } = req.body;

  if (
    !name ||
    !registrationNumber ||
    !email ||
    !phone ||
    !address?.city ||
    !address?.state
  ) {
    return res.status(400).json({
      success: false,
      message:
        "Name, registration number, email, phone, city and state are required",
    });
  }

  const existingHospital = await Hospital.findOne({
    registrationNumber: registrationNumber.trim().toUpperCase(),
  });

  if (existingHospital) {
    return res.status(409).json({
      success: false,
      message: "Hospital registration number already exists",
    });
  }

  const hospital = await Hospital.create({
    name,
    registrationNumber,
    email,
    phone,
    website,
    address,
    description,
    facilities,
    logo,
    createdBy: req.user._id,
  });
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "hospital.created",
    resourceType: "hospital",
    resourceId: hospital._id,
    metadata: {},
    request: req,
  });

  res.status(201).json({
    success: true,
    message: "Hospital created successfully",
    hospital,
  });
});

// GET: Get all active hospitals (Public)
export const getAllHospitals = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 10));

  const filter = { isActive: true };

  if (req.query.city) {
    filter["address.city"] = {
      $regex: req.query.city,
      $options: "i",
    };
  }

  const hospitals = await Hospital.find(filter)
    .select("-createdBy -registrationNumber")
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  const total = await Hospital.countDocuments(filter);

  res.status(200).json({
    success: true,
    total,
    page,
    pages: Math.ceil(total / limit),
    hospitals,
  });
});

// GET: Get one active hospital (Public)
export const getHospitalById = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid hospital ID",
    });
  }

  const hospital = await Hospital.findOne({
    _id: req.params.id,
    isActive: true,
  }).select("-createdBy -registrationNumber");

  if (!hospital) {
    return res.status(404).json({
      success: false,
      message: "Hospital not found",
    });
  }

  const departments = await Department.find({
    hospital: hospital._id,
    isActive: true,
  }).select("name description headDoctor");

  res.status(200).json({
    success: true,
    message: "Hospital details fetched successfully",
    hospital,
    departments,
  });
});

// PUT: Update hospital (Admin)
export const updateHospital = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid hospital ID",
    });
  }

  const hospital = await Hospital.findById(req.params.id);

  if (!hospital) {
    return res.status(404).json({
      success: false,
      message: "Hospital not found",
    });
  }

  const allowedFields = [
    "name",
    "email",
    "phone",
    "website",
    "address",
    "description",
    "facilities",
    "logo",
  ];

  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) {
      hospital[field] = req.body[field];
    }
  });

  await hospital.save();
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "hospital.updated",
    resourceType: "hospital",
    resourceId: hospital._id,
    metadata: {},
    request: req,
  });

  res.status(200).json({
    success: true,
    message: "Hospital updated successfully",
    hospital,
  });
});

// PATCH: Deactivate hospital instead of permanently deleting it (Admin)
export const deactivateHospital = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid hospital ID",
    });
  }

  const hospital = await Hospital.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true, runValidators: true },
  );

  if (!hospital) {
    return res.status(404).json({
      success: false,
      message: "Hospital not found",
    });
  }

  // Also deactivate its departments.
  await Department.updateMany({ hospital: hospital._id }, { isActive: false });
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "hospital.deactivated",
    resourceType: "hospital",
    resourceId: hospital._id,
    metadata: {},
    request: req,
  });

  res.status(200).json({
    success: true,
    message: "Hospital and its departments deactivated successfully",
  });
});

// PUT: Assign a doctor to a hospital and department (Admin)
export const assignDoctorToHospital = asyncHandler(async (req, res) => {
  const { doctorId, hospitalId, departmentId } = req.body;

  if (
    !mongoose.isValidObjectId(doctorId) ||
    !mongoose.isValidObjectId(hospitalId)
  ) {
    return res.status(400).json({
      success: false,
      message: "Valid doctor ID and hospital ID are required",
    });
  }

  const doctor = await Doctor.findById(doctorId);

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor not found",
    });
  }

  const hospital = await Hospital.findOne({
    _id: hospitalId,
    isActive: true,
  });

  if (!hospital) {
    return res.status(404).json({
      success: false,
      message: "Active hospital not found",
    });
  }

  let department = null;

  if (departmentId) {
    if (!mongoose.isValidObjectId(departmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID",
      });
    }

    department = await Department.findOne({
      _id: departmentId,
      hospital: hospitalId,
      isActive: true,
    });

    if (!department) {
      return res.status(400).json({
        success: false,
        message: "Department does not belong to this hospital or is inactive",
      });
    }
  }

  doctor.hospital = hospital._id;
  doctor.department = department ? department._id : null;

  await doctor.save();
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "doctor.hospital_assignment.updated",
    resourceType: "doctor",
    resourceId: doctor._id,
    metadata: { hospitalId: String(hospital._id), departmentId: department ? String(department._id) : null },
    request: req,
  });

  res.status(200).json({
    success: true,
    message: "Doctor assigned to hospital successfully",
    doctor: {
      id: doctor._id,
      hospital: doctor.hospital,
      department: doctor.department,
    },
  });
});
