import mongoose from "mongoose";

const hospitalSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Hospital name is required"],
      trim: true,
      minlength: 2,
      maxlength: 150,
    },

    registrationNumber: {
      type: String,
      required: [true, "Hospital registration number is required"],
      unique: true,
      trim: true,
      uppercase: true,
    },

    email: {
      type: String,
      required: [true, "Hospital email is required"],
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: [true, "Hospital phone number is required"],
      trim: true,
    },

    website: {
      type: String,
      trim: true,
      default: "",
    },

    address: {
      street: { type: String, trim: true, default: "" },
      city: { type: String, trim: true, required: true },
      state: { type: String, trim: true, required: true },
      country: { type: String, trim: true, default: "India" },
      postalCode: { type: String, trim: true, default: "" },
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    facilities: [
      {
        type: String,
        trim: true,
      },
    ],

    logo: {
      type: String,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
);

const Hospital = mongoose.model("Hospital", hospitalSchema);

export default Hospital;
