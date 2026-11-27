import mongoose from "mongoose";

import Appointment from "../models/Appointment.js";
import Availability from "../models/Availability.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import AuditLog from "../models/AuditLog.js";
import { isFutureSlot } from "../utils/appointmentTime.js";
import { createNotification } from "../services/notificationService.js";
import { reserveAppointment } from "../services/appointmentService.js";

// 1. Book an appointment
export const bookAppointment = async (req, res, next) => {
  try {
    const { availabilityId, reason, notes = "" } = req.body;

    if (!availabilityId || !mongoose.isValidObjectId(availabilityId)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid availability ID",
      });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Appointment reason is required",
      });
    }

    const patient = await Patient.findOne({ user: req.user._id });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    const appointment = await reserveAppointment({
      availabilityId,
      patient,
      reason: reason.trim(),
      notes: notes.trim(),
    });

    return res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

// Admin books an available slot for an existing patient.
export const createAppointmentByAdmin = async (req, res, next) => {
  try {
    const { availabilityId, patientUserId, reason, notes = "" } = req.body;

    const patient = await Patient.findOne({ user: patientUserId })
      .populate("user", "isActive");

    if (!patient || !patient.user?.isActive) {
      return res.status(404).json({
        success: false,
        message: "Active patient account not found",
      });
    }

    const appointment = await reserveAppointment({
      availabilityId,
      patient,
      reason: reason.trim(),
      notes: notes.trim(),
    });

    await AuditLog.recordAction({
      actor: req.user._id,
      action: "appointment.created",
      resourceType: "appointment",
      resourceId: appointment._id,
      metadata: {
        patientId: patient._id,
        doctorId: appointment.doctor?._id,
        createdByAdmin: true,
      },
      request: req,
    });

    return res.status(201).json({
      success: true,
      message: "Appointment created for the patient",
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

// 2. Get logged-in patient's appointments
export const getMyAppointments = async (req, res, next) => {
  try {
    const patient = await Patient.findOne({ user: req.user._id });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    const appointments = await Appointment.find({
      patient: patient._id,
    })
      .populate({
        path: "doctor",
        select: "user specialization qualification experience",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate("hospital", "name address")
      .populate("department", "name")
      .sort({ appointmentDate: -1, startTime: -1 });

    return res.status(200).json({
      success: true,
      totalAppointments: appointments.length,
      appointments,
    });
  } catch (error) {
    next(error);
  }
};

// 3. Get logged-in doctor's appointments
export const getDoctorAppointments = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const appointments = await Appointment.find({
      doctor: doctor._id,
    })
      .populate({
        path: "patient",
        select: "user",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate("hospital", "name")
      .populate("department", "name")
      .sort({ appointmentDate: 1, startTime: 1 });

    return res.status(200).json({
      success: true,
      totalAppointments: appointments.length,
      appointments,
    });
  } catch (error) {
    next(error);
  }
};

// 4. Get appointment details with ownership check
export const getAppointmentById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    const appointment = await Appointment.findById(id)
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
      .populate("hospital", "name address")
      .populate("department", "name");

    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    if (req.activeRole === "patient") {
      const patient = await Patient.findOne({ user: req.user._id });

      if (!patient || !appointment.patient._id.equals(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this appointment",
        });
      }
    }

    if (req.activeRole === "doctor") {
      const doctor = await Doctor.findOne({ user: req.user._id });

      if (!doctor || !appointment.doctor._id.equals(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this appointment",
        });
      }
    }

    return res.status(200).json({
      success: true,
      appointment,
    });
  } catch (error) {
    next(error);
  }
};

// 5. Cancel an appointment by the patient
export const cancelAppointment = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const { cancellationReason = "" } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment ID",
      });
    }

    const patient = await Patient.findOne({ user: req.user._id });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    let cancelledAppointment;

    await session.withTransaction(async () => {
      const appointment = await Appointment.findOne({
        _id: id,
        patient: patient._id,
      }).session(session);

      if (!appointment) {
        throw Object.assign(new Error("Appointment not found"), {
          statusCode: 404,
        });
      }

      if (!["pending", "confirmed"].includes(appointment.status)) {
        throw Object.assign(new Error("This appointment cannot be cancelled"), {
          statusCode: 400,
        });
      }

      appointment.status = "cancelled";
      appointment.cancellationReason = cancellationReason.trim();
      appointment.cancelledBy = req.user._id;

      await appointment.save({ session });

      // Release the slot so another patient can book it.
      await Availability.findOneAndUpdate(
        {
          _id: appointment.availability,
          appointment: appointment._id,
          status: "booked",
        },
        {
          $set: {
            status: "available",
            appointment: null,
          },
        },
        { session },
      );

      const doctorProfile = await Doctor.findById(appointment.doctor)
        .select("user")
        .session(session);
      if (!doctorProfile) {
        throw Object.assign(new Error("Appointment doctor profile not found"), {
          statusCode: 404,
        });
      }

      await createNotification({
        userId: doctorProfile.user,
        title: "Appointment cancelled",
        message: `A patient cancelled the appointment for ${appointment.appointmentDate.toISOString().slice(0, 10)} at ${appointment.startTime}.`,
        type: "appointment",
        appointmentId: appointment._id,
        session,
      });

      cancelledAppointment = appointment;
    });

    await AuditLog.recordAction({
      actor: req.user._id,
      action: "appointment.cancelled_by_patient",
      resourceType: "appointment",
      resourceId: cancelledAppointment._id,
      metadata: { status: cancelledAppointment.status },
      request: req,
    });

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully",
      appointment: cancelledAppointment,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

export const rescheduleAppointment = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const { id } = req.params;
    const { availabilityId } = req.body || {};

    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(availabilityId)) {
      return res.status(400).json({
        success: false,
        message: "Valid appointment and availability IDs are required",
      });
    }

    const patient = await Patient.findOne({ user: req.user._id });
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found",
      });
    }

    let updatedAppointmentId;

    await session.withTransaction(async () => {
      const appointment = await Appointment.findOne({
        _id: id,
        patient: patient._id,
        status: { $in: ["pending", "confirmed"] },
      }).session(session);

      if (!appointment) {
        throw Object.assign(new Error("Appointment cannot be rescheduled"), {
          statusCode: 404,
        });
      }

      const newSlot = await Availability.findOne({
        _id: availabilityId,
        status: "available",
        appointment: null,
      }).session(session);

      if (!newSlot || !isFutureSlot(newSlot.date, newSlot.startTime)) {
        throw Object.assign(
          new Error("The selected appointment slot is unavailable or in the past"),
          { statusCode: 409 },
        );
      }

      const doctor = await Doctor.findOne({
        _id: newSlot.doctor,
        isApproved: true,
        approvalStatus: "approved",
      }).session(session);

      if (!doctor) {
        throw Object.assign(new Error("The selected doctor is not approved"), {
          statusCode: 403,
        });
      }

      const releasedSlot = await Availability.findOneAndUpdate(
        {
          _id: appointment.availability,
          appointment: appointment._id,
          status: "booked",
        },
        { $set: { status: "available", appointment: null } },
        { new: true, session },
      );

      if (!releasedSlot) {
        throw Object.assign(new Error("Unable to release the current slot"), {
          statusCode: 409,
        });
      }

      const reservedSlot = await Availability.findOneAndUpdate(
        {
          _id: newSlot._id,
          status: "available",
          appointment: null,
        },
        { $set: { status: "booked", appointment: appointment._id } },
        { new: true, session },
      );

      if (!reservedSlot) {
        throw Object.assign(new Error("The selected slot was just booked"), {
          statusCode: 409,
        });
      }

      appointment.availability = reservedSlot._id;
      appointment.doctor = doctor._id;
      appointment.hospital = newSlot.hospital || doctor.hospital || null;
      appointment.department = newSlot.department || doctor.department || null;
      appointment.appointmentDate = newSlot.date;
      appointment.startTime = newSlot.startTime;
      appointment.endTime = newSlot.endTime;
      appointment.status = "pending";
      appointment.reminder24hSent = false;
      appointment.reminder1hSent = false;
      appointment.cancellationReason = "";
      appointment.cancelledBy = null;
      await appointment.save({ session });

      await createNotification({
        userId: patient.user,
        title: "Appointment rescheduled",
        message: `Your appointment request was moved to ${newSlot.date.toISOString().slice(0, 10)} at ${newSlot.startTime} and is waiting for doctor confirmation.`,
        type: "appointment",
        appointmentId: appointment._id,
        session,
      });
      await createNotification({
        userId: doctor.user,
        title: "New appointment request",
        message: `A patient requested an appointment for ${newSlot.date.toISOString().slice(0, 10)} at ${newSlot.startTime}.`,
        type: "appointment",
        appointmentId: appointment._id,
        session,
      });

      updatedAppointmentId = appointment._id;
    });

    const appointment = await Appointment.findById(updatedAppointmentId)
      .populate({
        path: "doctor",
        select: "user specialization",
        populate: { path: "user", select: "name email" },
      })
      .populate("hospital", "name")
      .populate("department", "name");

    return res.status(200).json({
      success: true,
      message: "Appointment rescheduled. The doctor must confirm the new time.",
      appointment,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

export const cancelAppointmentByAdmin = async (req, res, next) => {
  const { id } = req.params;
  const session = await mongoose.startSession();

  if (!mongoose.isValidObjectId(id)) {
    await session.endSession();
    return res.status(400).json({ success: false, message: "Invalid appointment ID" });
  }

  try {
    let cancelledAppointment;
    await session.withTransaction(async () => {
      const appointment = await Appointment.findById(id).session(session);
      if (!appointment) {
        throw Object.assign(new Error("Appointment not found"), { statusCode: 404 });
      }
      if (!["pending", "confirmed"].includes(appointment.status)) {
        throw Object.assign(new Error("Only pending or confirmed appointments can be cancelled"), { statusCode: 400 });
      }

      appointment.status = "cancelled";
      appointment.cancellationReason = String(req.body?.cancellationReason || "Cancelled by administrator").trim();
      appointment.cancelledBy = req.user._id;
      await appointment.save({ session });

      await Availability.findOneAndUpdate(
        { _id: appointment.availability, appointment: appointment._id, status: "booked" },
        { $set: { status: "available", appointment: null } },
        { session },
      );

      const patientProfile = await Patient.findById(appointment.patient)
        .select("user")
        .session(session);
      const doctorProfile = await Doctor.findById(appointment.doctor)
        .select("user")
        .session(session);
      if (!patientProfile || !doctorProfile) {
        throw Object.assign(new Error("Appointment participant profile not found"), {
          statusCode: 404,
        });
      }
      await createNotification({
        userId: patientProfile.user,
        title: "Appointment cancelled",
        message: `Your appointment for ${appointment.appointmentDate.toISOString().slice(0, 10)} at ${appointment.startTime} was cancelled by an administrator.`,
        type: "appointment",
        appointmentId: appointment._id,
        session,
      });
      await createNotification({
        userId: doctorProfile.user,
        title: "Appointment cancelled",
        message: `An administrator cancelled the appointment for ${appointment.appointmentDate.toISOString().slice(0, 10)} at ${appointment.startTime}.`,
        type: "appointment",
        appointmentId: appointment._id,
        session,
      });

      cancelledAppointment = appointment;
    });

    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully",
      appointment: cancelledAppointment,
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

// 6. Doctor updates appointment status
export const updateAppointmentStatus = async (req, res, next) => {
  const { id } = req.params;
  const { status } = req.body || {};

  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment ID",
    });
  }

  if (!["confirmed", "completed", "cancelled"].includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Status must be confirmed, completed or cancelled",
    });
  }

  const session = await mongoose.startSession();

  try {
    let updatedAppointment;

    await session.withTransaction(async () => {
      const doctor = await Doctor.findOne({ user: req.user._id }).session(
        session,
      );

      if (!doctor) {
        throw Object.assign(new Error("Doctor profile not found"), {
          statusCode: 404,
        });
      }

      const appointment = await Appointment.findOne({
        _id: id,
        doctor: doctor._id,
      }).session(session);

      if (!appointment) {
        throw Object.assign(new Error("Appointment not found"), {
          statusCode: 404,
        });
      }

      if (appointment.status === "cancelled") {
        throw Object.assign(
          new Error("Cancelled appointments cannot be updated"),
          { statusCode: 400 },
        );
      }

      if (appointment.status === "completed") {
        throw Object.assign(new Error("Appointment is already completed"), {
          statusCode: 400,
        });
      }

      if (status === "cancelled" && appointment.status !== "pending") {
        throw Object.assign(
          new Error("Only pending appointments can be declined"),
          { statusCode: 400 },
        );
      }

      if (status === "completed" && appointment.status !== "confirmed") {
        throw Object.assign(
          new Error("Confirm the appointment before completing it"),
          { statusCode: 400 },
        );
      }

      if (
        status === "completed" &&
        isFutureSlot(appointment.appointmentDate, appointment.endTime)
      ) {
        throw Object.assign(
          new Error(
            "An appointment cannot be completed before its scheduled end time",
          ),
          { statusCode: 400 },
        );
      }

      appointment.status = status;
      if (status === "cancelled") {
        appointment.cancelledBy = req.user._id;
        appointment.cancellationReason = "Declined by doctor";
      }
      await appointment.save({ session });

      if (status === "cancelled") {
        const releasedSlot = await Availability.findOneAndUpdate(
          {
            _id: appointment.availability,
            appointment: appointment._id,
            status: "booked",
          },
          {
            $set: {
              status: "available",
              appointment: null,
            },
          },
          { new: true, session },
        );

        if (!releasedSlot) {
          throw Object.assign(
            new Error("Unable to release the appointment slot"),
            { statusCode: 409 },
          );
        }
      }

      const patientProfile = await Patient.findById(appointment.patient)
        .select("user")
        .session(session);
      if (!patientProfile) {
        throw Object.assign(new Error("Appointment patient profile not found"), {
          statusCode: 404,
        });
      }

      const notificationMessages = {
        confirmed: {
          title: "Appointment confirmed",
          message: `Your appointment for ${appointment.appointmentDate.toISOString().slice(0, 10)} at ${appointment.startTime} was confirmed.`,
        },
        completed: {
          title: "Appointment completed",
          message: "Your doctor marked the appointment as completed. You can now leave a review.",
        },
        cancelled: {
          title: "Appointment declined",
          message: `Your appointment request for ${appointment.appointmentDate.toISOString().slice(0, 10)} at ${appointment.startTime} was declined by the doctor.`,
        },
      };
      await createNotification({
        userId: patientProfile.user,
        ...notificationMessages[status],
        type: "appointment",
        appointmentId: appointment._id,
        session,
      });

      updatedAppointment = appointment._id;
    });

    return res.status(200).json({
      success: true,
      message: `Appointment ${status} successfully`,
      appointment: await Appointment.findById(updatedAppointment),
    });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
};

// 7. Admin views all appointments
export const getAllAppointments = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);

    const filter = {};

    if (req.query.status) {
      const allowedStatuses = [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
      ];

      if (!allowedStatuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment status",
        });
      }

      filter.status = req.query.status;
    }

    const [appointments, totalAppointments] = await Promise.all([
      Appointment.find(filter)
        .populate({
          path: "patient",
          populate: { path: "user", select: "name email" },
        })
        .populate({
          path: "doctor",
          select: "user specialization",
          populate: { path: "user", select: "name email" },
        })
        .sort({ appointmentDate: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      Appointment.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      totalAppointments,
      currentPage: page,
      totalPages: Math.ceil(totalAppointments / limit),
      appointments,
    });
  } catch (error) {
    next(error);
  }
};
