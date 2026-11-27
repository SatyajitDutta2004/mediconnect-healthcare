import mongoose from "mongoose";
import Appointment from "../models/Appointment.js";
import Availability from "../models/Availability.js";
import Doctor from "../models/Doctor.js";
import { isFutureSlot } from "../utils/appointmentTime.js";
import { createNotification } from "./notificationService.js";

export const reserveAppointment = async ({ availabilityId, patient, reason, notes }) => {
  const session = await mongoose.startSession();

  try {
    let bookedAppointment;

    await session.withTransaction(async () => {
      const slot = await Availability.findById(availabilityId).session(session);

      if (!slot) {
        throw Object.assign(new Error("Availability slot not found"), {
          statusCode: 404,
        });
      }

      if (slot.status !== "available" || slot.appointment) {
        throw Object.assign(
          new Error("This appointment slot is already booked or blocked"),
          { statusCode: 409 },
        );
      }

      if (!isFutureSlot(slot.date, slot.startTime)) {
        throw Object.assign(new Error("This slot is in the past"), {
          statusCode: 400,
        });
      }

      const doctor = await Doctor.findOne({
        _id: slot.doctor,
        isApproved: true,
        approvalStatus: "approved",
      }).session(session);

      if (!doctor) {
        throw Object.assign(
          new Error("This doctor is not currently approved"),
          { statusCode: 403 },
        );
      }

      const appointments = await Appointment.create(
        [
          {
            patient: patient._id,
            doctor: doctor._id,
            availability: slot._id,
            hospital: slot.hospital || doctor.hospital || null,
            department: slot.department || doctor.department || null,
            appointmentDate: slot.date,
            startTime: slot.startTime,
            endTime: slot.endTime,
            reason,
            notes,
            status: "pending",
          },
        ],
        { session },
      );

      bookedAppointment = appointments[0];

      const updatedSlot = await Availability.findOneAndUpdate(
        {
          _id: slot._id,
          status: "available",
          appointment: null,
        },
        {
          $set: {
            status: "booked",
            appointment: bookedAppointment._id,
          },
        },
        {
          new: true,
          session,
        },
      );

      if (!updatedSlot) {
        throw Object.assign(
          new Error("This slot was just booked by another user"),
          { statusCode: 409 },
        );
      }

      const dateLabel = slot.date.toISOString().slice(0, 10);
      await createNotification({
        userId: patient.user,
        title: "Appointment request submitted",
        message: `Your appointment request for ${dateLabel} at ${slot.startTime} is waiting for doctor confirmation.`,
        type: "appointment",
        appointmentId: bookedAppointment._id,
        session,
      });
      await createNotification({
        userId: doctor.user,
        title: "New appointment request",
        message: `A patient requested an appointment for ${dateLabel} at ${slot.startTime}.`,
        type: "appointment",
        appointmentId: bookedAppointment._id,
        session,
      });
    });

    return await Appointment.findById(bookedAppointment._id)
      .populate({
        path: "patient",
        populate: { path: "user", select: "name email phone profileImage" },
      })
      .populate({
        path: "doctor",
        select: "user specialization qualification experience profileImage",
        populate: {
          path: "user",
          select: "name email phone profileImage",
        },
      })
      .populate("hospital", "name address")
      .populate("department", "name");
  } finally {
    await session.endSession();
  }
};