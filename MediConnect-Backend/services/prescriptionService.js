import Appointment from "../models/Appointment.js";
import Doctor from "../models/Doctor.js";
import Prescription from "../models/Prescription.js";
import ApiError from "../utils/ApiError.js";

export const createPrescriptionForAppointment = async ({
  doctorUserId,
  appointmentId,
  diagnosis,
  medicines,
  advice,
  followUpDate,
}) => {
  const doctor = await Doctor.findOne({
    user: doctorUserId,
    isApproved: true,
    approvalStatus: "approved",
  });
  if (!doctor) {
    throw new ApiError(403, "Only approved doctors can create prescriptions");
  }

  const appointment = await Appointment.findOne({
    _id: appointmentId,
    doctor: doctor._id,
    status: { $in: ["confirmed", "completed"] },
  });
  if (!appointment) {
    throw new ApiError(404, "Confirmed or completed appointment not found for this doctor");
  }

  if (!Array.isArray(medicines) || medicines.length === 0) {
    throw new ApiError(400, "At least one medicine is required");
  }

  const parsedFollowUpDate = followUpDate ? new Date(followUpDate) : null;
  if (parsedFollowUpDate && Number.isNaN(parsedFollowUpDate.getTime())) {
    throw new ApiError(400, "Invalid follow-up date");
  }

  return Prescription.create({
    patient: appointment.patient,
    doctor: doctor._id,
    appointment: appointment._id,
    diagnosis: String(diagnosis || "").trim(),
    medicines,
    advice,
    followUpDate: parsedFollowUpDate,
  });
};