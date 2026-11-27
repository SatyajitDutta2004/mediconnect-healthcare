import mongoose from "mongoose";

import Prescription from "../models/Prescription.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import asyncHandler from "../utils/asyncHandler.js";
import { createPrescriptionForAppointment } from "../services/prescriptionService.js";

// 1. Doctor creates a prescription
export const createPrescription = asyncHandler(async (req, res) => {
  const prescription = await createPrescriptionForAppointment({
    ...req.body,
    doctorUserId: req.user._id,
  });

  return res.status(201).json({
    success: true,
    message: "Prescription created successfully",
    prescription,
  });
});

// 2. Patient views their own prescriptions
export const getMyPrescriptions = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({
      user: req.user._id,
    });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    const prescriptions = await Prescription.find({
      patient: patient._id,
    })
      .populate({
        path: "doctor",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate("appointment", "appointmentDate startTime endTime status")
      .sort({ prescriptionDate: -1 });

    return res.status(200).json({
      success: true,
      totalPrescriptions: prescriptions.length,
      prescriptions,
    });
  } catch (error) {
    next(error);
  }
};

// 3. Doctor views prescriptions for a patient
export const getPatientPrescriptions = async (req, res, next) => {
  try {
    const { patientId } = req.params;

    if (!mongoose.isValidObjectId(patientId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid patient ID",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const patient = await Patient.findById(patientId);

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found",
      });
    }

    const prescriptions = await Prescription.find({
      patient: patient._id,
      doctor: doctor._id,
    })
      .populate("appointment", "appointmentDate startTime endTime status")
      .sort({ prescriptionDate: -1 });

    return res.status(200).json({
      success: true,
      totalPrescriptions: prescriptions.length,
      prescriptions,
    });
  } catch (error) {
    next(error);
  }
};

// 4. Get a prescription by ID
export const getPrescriptionById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid prescription ID",
      });
    }

    const prescription = await Prescription.findById(id)
      .populate({
        path: "patient",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate({
        path: "doctor",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate("appointment", "appointmentDate startTime endTime status");

    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: "Prescription not found",
      });
    }

    if (req.activeRole === "patient") {
      const patient = await Patient.findOne({
        user: req.user._id,
      });

      if (!patient || !prescription.patient._id.equals(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this prescription",
        });
      }
    }

    if (req.activeRole === "doctor") {
      const doctor = await Doctor.findOne({
        user: req.user._id,
      });

      if (!doctor || !prescription.doctor._id.equals(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this prescription",
        });
      }
    }

    return res.status(200).json({
      success: true,
      prescription,
    });
  } catch (error) {
    next(error);
  }
};

// 5. Admin views all prescriptions
export const getAllPrescriptions = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);

    const [prescriptions, totalPrescriptions] = await Promise.all([
      Prescription.find()
        .populate("patient", "user")
        .populate("doctor", "user specialization")
        .sort({ prescriptionDate: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      Prescription.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      totalPrescriptions,
      currentPage: page,
      totalPages: Math.ceil(totalPrescriptions / limit),
      prescriptions,
    });
  } catch (error) {
    next(error);
  }
};
