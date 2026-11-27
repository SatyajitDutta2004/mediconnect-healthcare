import fs from "fs";
import path from "path";

import MedicalRecord from "../models/MedicalRecord.js";
import Prescription from "../models/Prescription.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import asyncHandler from "../utils/asyncHandler.js";

import { generatePrescriptionPdf } from "../services/pdfService.js";

// UPLOAD MEDICAL REPORT
export const downloadMedicalReport = asyncHandler(async (req, res) => {
  const record = await MedicalRecord.findById(req.params.recordId);

  if (!record || !record.reportUrl) {
    return res.status(404).json({
      success: false,
      message: "Medical report not found",
    });
  }

  const patient = await Patient.findOne({ user: req.user._id });
  const doctor = await Doctor.findOne({ user: req.user._id });

  const isPatientOwner =
    patient && String(record.patient) === String(patient._id);

  const isDoctorOwner = doctor && String(record.doctor) === String(doctor._id);

  if (!isPatientOwner && !isDoctorOwner && req.activeRole !== "admin") {
    return res.status(403).json({
      success: false,
      message: "You cannot access this medical report",
    });
  }

  const filename = path.basename(record.reportUrl);

  const filePath = path.resolve("uploads/medical-reports", filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      success: false,
      message: "Stored report file not found",
    });
  }

  res.download(filePath, filename);
});

export const uploadMedicalReport = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: "Please select a report file",
    });
  }

  const record = await MedicalRecord.findById(req.params.recordId);

  if (!record) {
    fs.unlinkSync(req.file.path);

    return res.status(404).json({
      success: false,
      message: "Medical record not found",
    });
  }

  const doctor = await Doctor.findOne({ user: req.user._id });
  const patient = await Patient.findOne({ user: req.user._id });

  const isDoctorOwner = doctor && String(record.doctor) === String(doctor._id);

  const isPatientOwner =
    patient && String(record.patient) === String(patient._id);

  if (!isDoctorOwner && !isPatientOwner && req.activeRole !== "admin") {
    fs.unlinkSync(req.file.path);

    return res.status(403).json({
      success: false,
      message: "You cannot upload a file to this record",
    });
  }

  record.reportUrl = `/uploads/medical-reports/${path.basename(req.file.filename)}`;

  await record.save();

  res.status(200).json({
    success: true,
    message: "Medical report uploaded successfully",
    reportUrl: record.reportUrl,
    medicalRecord: record,
  });
});

// DOWNLOAD PRESCRIPTION PDF
export const downloadPrescriptionPDF = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id)
    .populate({ path: "patient", populate: { path: "user", select: "name" } })
    .populate({ path: "doctor", populate: { path: "user", select: "name" } })
    .populate("appointment");

  if (!prescription) {
    return res.status(404).json({
      success: false,
      message: "Prescription not found",
    });
  }

  const patient = await Patient.findOne({ user: req.user._id });
  const doctor = await Doctor.findOne({ user: req.user._id });

  const isPatientOwner =
    patient && String(prescription.patient._id) === String(patient._id);

  const isDoctorOwner =
    doctor && String(prescription.doctor._id) === String(doctor._id);

  if (!isPatientOwner && !isDoctorOwner && req.activeRole !== "admin") {
    return res.status(403).json({
      success: false,
      message: "You cannot access this prescription",
    });
  }

  const pdf = await generatePrescriptionPdf(prescription);

  res.setHeader("Content-Type", "application/pdf");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename=prescription-${prescription._id}.pdf`,
  );
  res.send(pdf);
});
