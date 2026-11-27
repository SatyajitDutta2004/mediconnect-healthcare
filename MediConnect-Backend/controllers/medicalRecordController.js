import mongoose from "mongoose";

import MedicalRecord from "../models/MedicalRecord.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";

// 1. Doctor creates a medical record
export const createMedicalRecord = async (req, res, next) => {
  try {
    const {
      appointmentId,
      title,
      recordType,
      symptoms,
      diagnosis,
      treatment,
      notes,
      reportUrl,
    } = req.body;

    if (!appointmentId || !mongoose.isValidObjectId(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid appointment ID",
      });
    }

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Medical record title is required",
      });
    }

    const doctor = await Doctor.findOne({
      user: req.user._id,
      isApproved: true,
      approvalStatus: "approved",
    });

    if (!doctor) {
      return res.status(403).json({
        success: false,
        message: "Only approved doctors can create medical records",
      });
    }

    // Confirm that this appointment belongs to this doctor.
    const appointment = await Appointment.findOne({
      _id: appointmentId,
      doctor: doctor._id,
      status: { $in: ["confirmed", "completed"] },
    });

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Confirmed or completed appointment not found for this doctor",
      });
    }

    const medicalRecord = await MedicalRecord.create({
      patient: appointment.patient,
      doctor: doctor._id,
      appointment: appointment._id,
      title: title.trim(),
      recordType,
      symptoms,
      diagnosis,
      treatment,
      notes,
      reportUrl,
    });

    return res.status(201).json({
      success: true,
      message: "Medical record created successfully",
      medicalRecord,
    });
  } catch (error) {
    next(error);
  }
};

// 2. Patient views their own medical records
export const getMyMedicalRecords = async (req, res, next) => {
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

    const records = await MedicalRecord.find({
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
      .sort({ recordDate: -1 });

    return res.status(200).json({
      success: true,
      totalRecords: records.length,
      medicalRecords: records,
    });
  } catch (error) {
    next(error);
  }
};

// 3. Doctor views records of a patient they have treated
export const getPatientMedicalRecords = async (req, res, next) => {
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

    // Only return records created by this doctor.
    const records = await MedicalRecord.find({
      patient: patient._id,
      doctor: doctor._id,
    })
      .populate("appointment", "appointmentDate startTime endTime status")
      .sort({ recordDate: -1 });

    return res.status(200).json({
      success: true,
      totalRecords: records.length,
      medicalRecords: records,
    });
  } catch (error) {
    next(error);
  }
};

// 4. Get one medical record by ID
export const getMedicalRecordById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medical record ID",
      });
    }

    const record = await MedicalRecord.findById(id)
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

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found",
      });
    }

    if (req.activeRole === "patient") {
      const patient = await Patient.findOne({
        user: req.user._id,
      });

      if (!patient || !record.patient._id.equals(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this medical record",
        });
      }
    }

    if (req.activeRole === "doctor") {
      const doctor = await Doctor.findOne({
        user: req.user._id,
      });

      if (!doctor || !record.doctor._id.equals(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this medical record",
        });
      }
    }

    return res.status(200).json({
      success: true,
      medicalRecord: record,
    });
  } catch (error) {
    next(error);
  }
};

// 5. Admin views all medical records
export const getAllMedicalRecords = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);

    const [records, totalRecords] = await Promise.all([
      MedicalRecord.find()
        .populate("patient", "user")
        .populate("doctor", "user specialization")
        .sort({ recordDate: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      MedicalRecord.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      totalRecords,
      currentPage: page,
      totalPages: Math.ceil(totalRecords / limit),
      medicalRecords: records,
    });
  } catch (error) {
    next(error);
  }
};
