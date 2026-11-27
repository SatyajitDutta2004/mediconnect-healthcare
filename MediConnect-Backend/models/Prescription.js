import mongoose from "mongoose";

const medicineSchema = new mongoose.Schema(
  {
    medicineName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    dosage: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    frequency: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    duration: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    instructions: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
  },
  { _id: true },
);

const prescriptionSchema = new mongoose.Schema(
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
      unique: true,
    },

    diagnosis: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    medicines: {
      type: [medicineSchema],
      required: true,
      validate: {
        validator: function (medicines) {
          return medicines.length > 0;
        },
        message: "At least one medicine is required",
      },
    },

    advice: {
      type: String,
      trim: true,
      default: "",
      maxlength: 2000,
    },

    followUpDate: {
      type: Date,
      default: null,
    },

    prescriptionDate: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

prescriptionSchema.index({ patient: 1, prescriptionDate: -1 });
prescriptionSchema.index({ doctor: 1, prescriptionDate: -1 });

const Prescription = mongoose.model("Prescription", prescriptionSchema);

export default Prescription;
