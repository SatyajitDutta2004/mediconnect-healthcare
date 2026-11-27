import mongoose from "mongoose";
import Department from "../models/Department.js";
import Hospital from "../models/Hospital.js";
import Doctor from "../models/Doctor.js";
import asyncHandler from "../utils/asyncHandler.js";
import AuditLog from "../models/AuditLog.js";

// POST: Create a department (Admin)
export const createDepartment = asyncHandler(async (req, res) => {
  const { name, description, hospital } = req.body;

  if (!name || !hospital) {
    return res.status(400).json({
      success: false,
      message: "Department name and hospital ID are required",
    });
  }

  if (!mongoose.isValidObjectId(hospital)) {
    return res.status(400).json({
      success: false,
      message: "Invalid hospital ID",
    });
  }

  const hospitalExists = await Hospital.findOne({
    _id: hospital,
    isActive: true,
  });

  if (!hospitalExists) {
    return res.status(404).json({
      success: false,
      message: "Active hospital not found",
    });
  }

  const existingDepartment = await Department.findOne({
    hospital,
    name: name.trim(),
    isActive: true,
  });

  if (existingDepartment) {
    return res.status(409).json({
      success: false,
      message: "This department already exists in the hospital",
    });
  }

  const department = await Department.create({
    name,
    description,
    hospital,
  });
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "department.created",
    resourceType: "department",
    resourceId: department._id,
    metadata: { hospitalId: String(hospital) },
    request: req,
  });

  res.status(201).json({
    success: true,
    message: "Department created successfully",
    department,
  });
});

// GET: Get all departments for a hospital (Public)
export const getHospitalDepartments = asyncHandler(async (req, res) => {
  const { hospitalId } = req.params;

  if (!mongoose.isValidObjectId(hospitalId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid hospital ID",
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

  const departments = await Department.find({
    hospital: hospitalId,
    isActive: true,
  })
    .populate({
      path: "headDoctor",
      select: "specialization experience averageRating user",
      populate: {
        path: "user",
        select: "name",
      },
    })
    .sort({ name: 1 });

  res.status(200).json({
    success: true,
    total: departments.length,
    departments,
  });
});

// GET: Get one department (Public)
export const getDepartmentById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid department ID",
    });
  }

  const department = await Department.findOne({
    _id: id,
    isActive: true,
  }).populate("hospital", "name address");

  if (!department || !department.hospital || !department.hospital.isActive) {
    return res.status(404).json({
      success: false,
      message: "Active department not found",
    });
  }

  res.status(200).json({
    success: true,
    department,
  });
});

// PUT: Update department (Admin)
export const updateDepartment = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid department ID",
    });
  }

  const department = await Department.findById(id);

  if (!department) {
    return res.status(404).json({
      success: false,
      message: "Department not found",
    });
  }

  if (req.body.name !== undefined) {
    department.name = req.body.name;
  }

  if (req.body.description !== undefined) {
    department.description = req.body.description;
  }

  if (req.body.headDoctor !== undefined) {
    if (req.body.headDoctor === null || req.body.headDoctor === "") {
      department.headDoctor = null;
    } else {
      if (!mongoose.isValidObjectId(req.body.headDoctor)) {
        return res.status(400).json({
          success: false,
          message: "Invalid doctor ID",
        });
      }

      const doctor = await Doctor.findOne({
        _id: req.body.headDoctor,
        hospital: department.hospital,
        isApproved: true,
        approvalStatus: "approved",
      });

      if (!doctor) {
        return res.status(400).json({
          success: false,
          message: "Approved doctor does not belong to this hospital",
        });
      }

      department.headDoctor = doctor._id;
    }
  }

  await department.save();
  await AuditLog.recordAction({
    actor: req.user._id,
    action: "department.updated",
    resourceType: "department",
    resourceId: department._id,
    metadata: {},
    request: req,
  });

  res.status(200).json({
    success: true,
    message: "Department updated successfully",
    department,
  });
});

// PATCH: Deactivate department (Admin)
export const deactivateDepartment = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid department ID",
    });
  }

  const department = await Department.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true },
  );

  if (!department) {
    return res.status(404).json({
      success: false,
      message: "Department not found",
    });
  }

  await AuditLog.recordAction({
    actor: req.user._id,
    action: "department.deactivated",
    resourceType: "department",
    resourceId: department._id,
    metadata: {},
    request: req,
  });

  res.status(200).json({
    success: true,
    message: "Department deactivated successfully",
  });
});
