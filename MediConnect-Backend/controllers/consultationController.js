import mongoose from "mongoose";

import Consultation from "../models/Consultation.js";
import Appointment from "../models/Appointment.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import { createVideoMeeting } from "../services/videoService.js";
import { createNotification } from "../services/notificationService.js";

const updateConsultationStatus = async ({
  consultationId,
  userId,
  currentStatus,
  nextStatus,
  title,
  message,
  cancellationReason = "",
}) => {
  const session = await mongoose.startSession();

  try {
    let updatedConsultation;
    await session.withTransaction(async () => {
      const doctor = await Doctor.findOne({
        user: userId,
        isApproved: true,
        approvalStatus: "approved",
      }).session(session);

      if (!doctor) {
        throw Object.assign(new Error("Approved doctor profile not found"), {
          statusCode: 404,
        });
      }

      const consultation = await Consultation.findOne({
        _id: consultationId,
        doctor: doctor._id,
        status: currentStatus,
      }).session(session);

      if (!consultation) {
        throw Object.assign(new Error(`${currentStatus[0].toUpperCase()}${currentStatus.slice(1)} consultation not found`), {
          statusCode: 404,
        });
      }

      consultation.status = nextStatus;
      if (nextStatus === "ongoing") consultation.startedAt = new Date();
      if (nextStatus === "completed") consultation.endedAt = new Date();
      if (nextStatus === "cancelled") consultation.cancellationReason = cancellationReason;
      await consultation.save({ session });

      const patient = await Patient.findById(consultation.patient)
        .select("user")
        .session(session);
      if (!patient) {
        throw Object.assign(new Error("Consultation patient profile not found"), {
          statusCode: 404,
        });
      }

      await createNotification({
        userId: patient.user,
        title,
        message,
        type: "consultation",
        appointmentId: consultation.appointment,
        session,
      });

      updatedConsultation = consultation;
    });

    return updatedConsultation;
  } finally {
    await session.endSession();
  }
};

// 1. Doctor creates an online consultation
export const createConsultation = async (req, res, next) => {
  try {
    const { appointmentId } = req.body;

    if (!appointmentId || !mongoose.isValidObjectId(appointmentId)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid appointment ID",
      });
    }

    const session = await mongoose.startSession();
    let consultation;
    try {
      await session.withTransaction(async () => {
        const doctor = await Doctor.findOne({
          user: req.user._id,
          isApproved: true,
          approvalStatus: "approved",
        }).session(session);

        if (!doctor) {
          throw Object.assign(new Error("Only approved doctors can create consultations"), {
            statusCode: 403,
          });
        }

        const appointment = await Appointment.findOne({
          _id: appointmentId,
          doctor: doctor._id,
          status: "confirmed",
        }).session(session);

        if (!appointment) {
          throw Object.assign(new Error("Confirmed appointment not found for this doctor"), {
            statusCode: 404,
          });
        }

        const existingConsultation = await Consultation.findOne({
          appointment: appointment._id,
        }).session(session);

        if (existingConsultation) {
          throw Object.assign(new Error("Consultation already exists for this appointment"), {
            statusCode: 409,
          });
        }

        const meeting = createVideoMeeting(appointment);
        const [createdConsultation] = await Consultation.create(
          [{
            appointment: appointment._id,
            patient: appointment.patient,
            doctor: doctor._id,
            ...meeting,
          }],
          { session },
        );

        const patient = await Patient.findById(appointment.patient)
          .select("user")
          .session(session);
        if (!patient) {
          throw Object.assign(new Error("Appointment patient profile not found"), {
            statusCode: 404,
          });
        }

        await createNotification({
          userId: patient.user,
          title: "Video consultation scheduled",
          message: `Your doctor scheduled a video call for ${appointment.appointmentDate.toISOString().slice(0, 10)} at ${appointment.startTime} (${process.env.APP_TIME_ZONE || "Asia/Kolkata"}).`,
          type: "consultation",
          appointmentId: appointment._id,
          session,
        });

        consultation = createdConsultation;
      });
    } finally {
      await session.endSession();
    }

    return res.status(201).json({
      success: true,
      message: "Online consultation created successfully",
      consultation,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Consultation already exists for this appointment",
      });
    }

    next(error);
  }
};

// 2. Patient views their consultations
export const getMyConsultations = async (req, res, next) => {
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

    const consultations = await Consultation.find({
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
      .sort({ scheduledAt: -1 });

    return res.status(200).json({
      success: true,
      totalConsultations: consultations.length,
      consultations,
    });
  } catch (error) {
    next(error);
  }
};

// 3. Doctor views their consultations
export const getDoctorConsultations = async (req, res, next) => {
  try {
    const doctor = await Doctor.findOne({
      user: req.user._id,
    });

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found",
      });
    }

    const consultations = await Consultation.find({
      doctor: doctor._id,
    })
      .populate({
        path: "patient",
        populate: {
          path: "user",
          select: "name email phone",
        },
      })
      .populate("appointment", "appointmentDate startTime endTime status")
      .sort({ scheduledAt: 1 });

    return res.status(200).json({
      success: true,
      totalConsultations: consultations.length,
      consultations,
    });
  } catch (error) {
    next(error);
  }
};

// 4. Get consultation details with ownership check
export const getConsultationById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid consultation ID",
      });
    }

    const consultation = await Consultation.findById(id)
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

    if (!consultation) {
      return res.status(404).json({
        success: false,
        message: "Consultation not found",
      });
    }

    if (req.activeRole === "patient") {
      const patient = await Patient.findOne({ user: req.user._id });

      if (!patient || !consultation.patient._id.equals(patient._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this consultation",
        });
      }
    }

    if (req.activeRole === "doctor") {
      const doctor = await Doctor.findOne({ user: req.user._id });

      if (!doctor || !consultation.doctor._id.equals(doctor._id)) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this consultation",
        });
      }
    }

    return res.status(200).json({
      success: true,
      consultation,
    });
  } catch (error) {
    next(error);
  }
};

// 5. Doctor starts a consultation
export const startConsultation = async (req, res, next) => {
  try {
    const consultation = await updateConsultationStatus({
      consultationId: req.params.id,
      userId: req.user._id,
      currentStatus: "scheduled",
      nextStatus: "ongoing",
      title: "Your video call is ready",
      message: "Your doctor started the video consultation. Open Video visits to join.",
    });

    return res.status(200).json({
      success: true,
      message: "Consultation started successfully",
      consultation,
    });
  } catch (error) {
    next(error);
  }
};

// 6. Doctor completes a consultation
export const completeConsultation = async (req, res, next) => {
  try {
    const consultation = await updateConsultationStatus({
      consultationId: req.params.id,
      userId: req.user._id,
      currentStatus: "ongoing",
      nextStatus: "completed",
      title: "Video consultation completed",
      message: "Your video consultation has been completed. You can leave feedback from Appointments.",
    });

    return res.status(200).json({
      success: true,
      message: "Consultation completed successfully",
      consultation,
    });
  } catch (error) {
    next(error);
  }
};

// 7. Doctor cancels a consultation
export const cancelConsultation = async (req, res, next) => {
  try {
    const cancellationReason = String(req.body?.cancellationReason || "").trim();
    const consultation = await updateConsultationStatus({
      consultationId: req.params.id,
      userId: req.user._id,
      currentStatus: "scheduled",
      nextStatus: "cancelled",
      title: "Video consultation cancelled",
      message: cancellationReason
        ? `Your doctor cancelled the video consultation. Reason: ${cancellationReason}`
        : "Your doctor cancelled the video consultation.",
      cancellationReason,
    });

    return res.status(200).json({
      success: true,
      message: "Consultation cancelled successfully",
      consultation,
    });
  } catch (error) {
    next(error);
  }
};

// 8. Admin views all consultations
export const getAllConsultations = async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);

    const filter = {};

    if (req.query.status) {
      const statuses = ["scheduled", "ongoing", "completed", "cancelled"];

      if (!statuses.includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid consultation status",
        });
      }

      filter.status = req.query.status;
    }

    const [consultations, totalConsultations] = await Promise.all([
      Consultation.find(filter)
        .select("-meetingLink -roomName")
        .populate({
          path: "patient",
          populate: {
            path: "user",
            select: "name email",
          },
        })
        .populate({
          path: "doctor",
          select: "user specialization",
          populate: {
            path: "user",
            select: "name email",
          },
        })
        .populate("appointment", "appointmentDate startTime endTime")
        .sort({ scheduledAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),

      Consultation.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      totalConsultations,
      currentPage: page,
      totalPages: Math.ceil(totalConsultations / limit),
      consultations,
    });
  } catch (error) {
    next(error);
  }
};
