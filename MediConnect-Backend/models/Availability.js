import mongoose from "mongoose";

const availabilitySchema = new mongoose.Schema(
  {
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Doctor",
      required: true,
    },

    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      default: null,
    },

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department",
      default: null,
    },

    // Stored as midnight UTC for the selected calendar date.
    date: {
      type: Date,
      required: true,
    },

    startTime: {
      type: String,
      required: true,
    },

    endTime: {
      type: String,
      required: true,
    },

    duration: {
      type: Number,
      required: true,
      min: 5,
      max: 120,
    },

    status: {
      type: String,
      enum: ["available", "booked", "blocked"],
      default: "available",
    },

    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// Prevent duplicate slots with the same doctor, date and start time.
availabilitySchema.index(
  { doctor: 1, date: 1, startTime: 1 },
  { unique: true },
);

// Useful for finding available slots.
availabilitySchema.index({
  doctor: 1,
  date: 1,
  status: 1,
});

const Availability = mongoose.model("Availability", availabilitySchema);

export default Availability;
