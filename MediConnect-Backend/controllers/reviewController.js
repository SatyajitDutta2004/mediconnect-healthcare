import mongoose from "mongoose";
import Review from "../models/Review.js";
import Patient from "../models/Patient.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import asyncHandler from "../utils/asyncHandler.js";

const updateDoctorRating = async (doctorId) => {
  const result = await Review.aggregate([
    {
      $match: {
        doctor: doctorId,
        isVisible: true,
      },
    },
    {
      $group: {
        _id: "$doctor",
        averageRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
      },
    },
  ]);

  await Doctor.findByIdAndUpdate(doctorId, {
    averageRating: result[0]?.averageRating || 0,
    totalReviews: result[0]?.totalReviews || 0,
  });
};

// CREATE REVIEW
export const createReview = asyncHandler(async (req, res) => {
  const { appointmentId, rating, comment } = req.body;

  if (!mongoose.isValidObjectId(appointmentId)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid appointment ID",
    });
  }

  if (rating === undefined || rating === null || rating === "") {
    return res.status(400).json({
      success: false,
      message: "A rating is required",
    });
  }

  if (
    comment !== undefined &&
    comment !== null &&
    (typeof comment !== "string" || comment.trim().length > 1000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Review comments must be 1000 characters or fewer",
    });
  }

  const numericRating = Number(rating);

  if (
    !Number.isInteger(numericRating) ||
    numericRating < 1 ||
    numericRating > 5
  ) {
    return res.status(400).json({
      success: false,
      message: "Rating must be an integer between 1 and 5",
    });
  }

  const patient = await Patient.findOne({ user: req.user._id });

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  const appointment = await Appointment.findOne({
    _id: appointmentId,
    patient: patient._id,
    status: "completed",
  });

  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: "Completed appointment not found",
    });
  }

  const existing = await Review.findOne({
    appointment: appointment._id,
  });

  if (existing) {
    return res.status(409).json({
      success: false,
      message: "Review already exists for this appointment",
    });
  }

  const review = await Review.create({
    patient: patient._id,
    doctor: appointment.doctor,
    appointment: appointment._id,
    rating: numericRating,
    comment: typeof comment === "string" ? comment.trim() : "",
  });

  await updateDoctorRating(appointment.doctor);

  res.status(201).json({
    success: true,
    message: "Review submitted successfully",
    review,
  });
});

// GET REVIEWS FOR A DOCTOR
export const getDoctorReviews = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.doctorId);

  if (!doctor || !doctor.isApproved) {
    return res.status(404).json({
      success: false,
      message: "Doctor not found",
    });
  }

  const reviews = await Review.find({
    doctor: doctor._id,
    isVisible: true,
  })
    .populate("patient", "user")
    .populate({
      path: "patient",
      populate: { path: "user", select: "name" },
    })
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    total: reviews.length,
    averageRating: doctor.averageRating,
    reviews,
  });
});

// GET MY REVIEWS
export const getMyReviews = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ user: req.user._id });

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  const reviews = await Review.find({ patient: patient._id })
    .populate({
      path: "doctor",
      select: "user specialization averageRating",
      populate: { path: "user", select: "name" },
    })
    .populate("appointment", "_id")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    total: reviews.length,
    reviews,
  });
});

// UPDATE MY REVIEW
export const updateReview = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body;

  if (
    comment !== undefined &&
    comment !== null &&
    (typeof comment !== "string" || comment.trim().length > 1000)
  ) {
    return res.status(400).json({
      success: false,
      message: "Review comments must be 1000 characters or fewer",
    });
  }

  const patient = await Patient.findOne({ user: req.user._id });

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  const review = await Review.findOne({
    _id: req.params.id,
    patient: patient._id,
  });

  if (!review) {
    return res.status(404).json({
      success: false,
      message: "Review not found",
    });
  }

  if (rating !== undefined) {
    const value = Number(rating);

    if (!Number.isInteger(value) || value < 1 || value > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5",
      });
    }

    review.rating = value;
  }

  if (comment !== undefined) {
    review.comment = typeof comment === "string" ? comment.trim() : "";
  }

  await review.save();
  await updateDoctorRating(review.doctor);

  res.status(200).json({
    success: true,
    message: "Review updated successfully",
    review,
  });
});

// DELETE MY REVIEW
export const deleteReview = asyncHandler(async (req, res) => {
  const patient = await Patient.findOne({ user: req.user._id });

  if (!patient) {
    return res.status(404).json({
      success: false,
      message: "Patient profile not found",
    });
  }

  const review = await Review.findOneAndDelete({
    _id: req.params.id,
    patient: patient._id,
  });

  if (!review) {
    return res.status(404).json({
      success: false,
      message: "Review not found",
    });
  }

  await updateDoctorRating(review.doctor);

  res.status(200).json({
    success: true,
    message: "Review deleted successfully",
  });
});

// ADMIN: HIDE OR SHOW REVIEW
export const moderateReview = asyncHandler(async (req, res) => {
  const { isVisible } = req.body;

  if (typeof isVisible !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "isVisible must be true or false",
    });
  }

  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { isVisible },
    { new: true, runValidators: true },
  );

  if (!review) {
    return res.status(404).json({
      success: false,
      message: "Review not found",
    });
  }

  await updateDoctorRating(review.doctor);

  res.status(200).json({
    success: true,
    message: "Review moderation updated",
    review,
  });
});

// ADMIN: VIEW ALL REVIEWS
export const getAllReviews = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

  const [reviews, total] = await Promise.all([
    Review.find()
      .populate({
        path: "patient",
        select: "user",
        populate: { path: "user", select: "name" },
      })
      .populate({
        path: "doctor",
        select: "specialization user",
        populate: { path: "user", select: "name" },
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Review.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    reviews,
  });
});
