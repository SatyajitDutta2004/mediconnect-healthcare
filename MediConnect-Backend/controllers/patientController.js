import Patient from "../models/Patient.js";
import asyncHandler from "../utils/asyncHandler.js";

// GET: View logged-in patient's profile
export const getPatientProfile = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({
    user: req.user._id,
  }).populate("user", "name email phone role");

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Patient profile fetched successfully",
    patient,
  });
});

// PUT: Update logged-in patient's profile
export const updatePatientProfile = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({
    user: req.user._id,
  });

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  const {
    dateOfBirth,
    gender,
    bloodGroup,
    address,
    emergencyContact,
    allergies,
    medicalConditions,
    profileImage,
  } = req.body;

  if (dateOfBirth !== undefined) patient.dateOfBirth = dateOfBirth;
  if (gender !== undefined) patient.gender = gender;
  if (bloodGroup !== undefined) patient.bloodGroup = bloodGroup;
  if (address !== undefined) patient.address = address;
  if (emergencyContact !== undefined)
    patient.emergencyContact = emergencyContact;
  if (allergies !== undefined) patient.allergies = allergies;
  if (medicalConditions !== undefined)
    patient.medicalConditions = medicalConditions;
  if (profileImage !== undefined) patient.profileImage = profileImage;

  await patient.save();

  res.status(200).json({
    success: true,
    message: "Patient profile updated successfully",
    patient,
  });
});
