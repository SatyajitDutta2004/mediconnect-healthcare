import mongoose from "mongoose";

const medicalRecordSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Patient",
      required: true,
    },

    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    recordType: {
      type: String,
      enum: [
        "consultation",
        "diagnosis",
        "lab-report",
        "prescription",
        "scan-report",
        "other",
      ],
      default: "consultation",
    },

    symptoms: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    diagnosis: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    treatment: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    notes: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    reportUrl: {
      type: String,
      trim: true,
      default: "",
    },

    recordDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

medicalRecordSchema.index({ patient: 1, recordDate: -1 });
medicalRecordSchema.index({ doctor: 1, recordDate: -1 });

const MedicalRecord = mongoose.model("MedicalRecord", medicalRecordSchema);

export default MedicalRecord;
