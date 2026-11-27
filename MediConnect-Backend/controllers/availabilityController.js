import mongoose from "mongoose";

import Availability from "../models/Availability.js";
import Doctor from "../models/Doctor.js";
import asyncHandler from "../utils/asyncHandler.js";
import generateSlots from "../utils/generateSlots.js";
import { getLocalDateTime, isFutureSlot } from "../utils/appointmentTime.js";

// Convert HH:mm into minutes after midnight.
const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const isValidTime = (time) => {
  return typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
};

// Convert YYYY-MM-DD into a date stored at UTC midnight.
const parseDate = (value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (date.toISOString().slice(0, 10) !== value) {
    return null;
  }

  return date;
};

// POST: Doctor creates availability slots
export const createAvailability = asyncHandler(async (req, res) => {
  const { date, startTime, endTime, slotDuration, breaks = [], doctorId } = req.body;

  if (!date || !startTime || !endTime || !slotDuration) {
    return res.status(400).json({
      success: false,
      message: "Date, start time, end time and slot duration are required",
    });
  }

  const selectedDate = parseDate(date);

  if (!selectedDate) {
    return res.status(400).json({
      success: false,
      message: "Date must be a valid YYYY-MM-DD date",
    });
  }

  if (date < getLocalDateTime().date) {
    return res.status(400).json({
      success: false,
      message: "Availability cannot be created for a past date",
    });
  }

  if (!isValidTime(startTime) || !isValidTime(endTime)) {
    return res.status(400).json({
      success: false,
      message: "Time must use HH:mm format",
    });
  }

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);

  if (startMinutes >= endMinutes) {
    return res.status(400).json({
      success: false,
      message: "End time must be later than start time",
    });
  }

  const duration = Number(slotDuration);

  if (!Number.isInteger(duration) || duration < 5 || duration > 120) {
    return res.status(400).json({
      success: false,
      message: "Slot duration must be between 5 and 120 minutes",
    });
  }

  if (endMinutes - startMinutes < duration) {
    return res.status(400).json({
      success: false,
      message: `The working hours must be at least ${duration} minutes to create one appointment slot`,
    });
  }

  if (!Array.isArray(breaks)) {
    return res.status(400).json({
      success: false,
      message: "Breaks must be an array",
    });
  }

  // Check that every break has valid times within the working schedule.
  const breakRanges = [];

  for (const item of breaks) {
    if (!isValidTime(item.startTime) || !isValidTime(item.endTime)) {
      return res.status(400).json({
        success: false,
        message: "Every break must have valid HH:mm start and end times",
      });
    }

    const breakStart = timeToMinutes(item.startTime);
    const breakEnd = timeToMinutes(item.endTime);

    if (
      breakStart >= breakEnd ||
      breakStart < startMinutes ||
      breakEnd > endMinutes
    ) {
      return res.status(400).json({
        success: false,
        message: "Break times must be inside the working schedule",
      });
    }

    breakRanges.push({ start: breakStart, end: breakEnd });
  }

  // Breaks cannot overlap one another.
  breakRanges.sort((a, b) => a.start - b.start);

  for (let i = 1; i < breakRanges.length; i++) {
    if (breakRanges[i].start < breakRanges[i - 1].end) {
      return res.status(400).json({
        success: false,
        message: "Break times cannot overlap",
      });
    }
  }

  if (req.activeRole === "admin" && !mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: "Select a valid approved doctor",
    });
  }

  // Doctors can schedule only themselves; admins can schedule an approved doctor.
  const doctor = await Doctor.findOne({
    ...(req.activeRole === "admin" ? { _id: doctorId } : { user: req.user._id }),
    isApproved: true,
    approvalStatus: "approved",
  });

  if (!doctor) {
    return res.status(403).json({
      success: false,
      message: "Availability can only be created for an approved doctor",
    });
  }

  const slots = generateSlots({
    doctor,
    date: selectedDate,
    startTime,
    endTime,
    duration,
    breaks,
  });

  if (slots.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Breaks overlap every appointment slot. Adjust the break times or working hours and try again.",
    });
  }

  const futureSlots = slots.filter(slot => isFutureSlot(slot.date, slot.startTime));
  if (futureSlots.length === 0) {
    return res.status(400).json({
      success: false,
      message: "No future appointment slots fit this schedule. Choose a future date or a later start time.",
    });
  }

  const existingSlots = await Availability.find({
    doctor: doctor._id,
    date: selectedDate,
    startTime: { $lt: endTime },
    endTime: { $gt: startTime },
  }).select("startTime endTime status");

  const slotsWithoutOverlap = futureSlots.filter(slot =>
    !existingSlots.some(
      existing =>
        slot.startTime < existing.endTime &&
        slot.endTime > existing.startTime,
    ),
  );

  if (slotsWithoutOverlap.length === 0) {
    const scheduleAlreadyExists = futureSlots.every(slot =>
      existingSlots.some(
        existing =>
          slot.startTime === existing.startTime &&
          slot.endTime === existing.endTime,
      ),
    );

    if (scheduleAlreadyExists) {
      const existingAvailableSlots = existingSlots.filter(
        slot => slot.status === "available" && isFutureSlot(selectedDate, slot.startTime),
      );

      return res.status(200).json({
        success: true,
        message: "This schedule already exists. No duplicate slots were added.",
        totalSlots: 0,
        skippedOverlappingSlots: futureSlots.length,
        alreadyExists: true,
        slots: existingAvailableSlots,
      });
    }

    return res.status(409).json({
      success: false,
      message: "No new slots were created. Every future slot overlaps existing availability for this date. Choose a different time or date.",
    });
  }

  const createdSlots = await Availability.insertMany(slotsWithoutOverlap);
  const skippedOverlappingSlots = futureSlots.length - slotsWithoutOverlap.length;

  res.status(201).json({
    success: true,
    message: "Availability slots created successfully",
    totalSlots: createdSlots.length,
    skippedOverlappingSlots,
    slots: createdSlots,
  });
});

// GET: Doctor views their own availability
export const getMyAvailability = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findOne({ user: req.user._id });

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor profile not found",
    });
  }

  const filter = { doctor: doctor._id };

  if (req.query.date) {
    const selectedDate = parseDate(req.query.date);

    if (!selectedDate) {
      return res.status(400).json({
        success: false,
        message: "Date must use YYYY-MM-DD format",
      });
    }

    filter.date = selectedDate;
  }

  const slots = await Availability.find(filter).sort({ date: 1, startTime: 1 });

  res.status(200).json({
    success: true,
    total: slots.length,
    slots,
  });
});

// GET: Public users view available slots for a doctor on a date
export const getDoctorAvailability = asyncHandler(async (req, res) => {
  const { doctorId } = req.params;
  const { date } = req.query;

  if (!mongoose.isValidObjectId(doctorId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid doctor ID",
    });
  }

  const selectedDate = parseDate(date);

  if (!selectedDate) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid date using YYYY-MM-DD format",
    });
  }

  const doctor = await Doctor.findOne({
    _id: doctorId,
    isApproved: true,
    approvalStatus: "approved",
  });

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Approved doctor not found",
    });
  }

  const matchingSlots = await Availability.find({
    doctor: doctorId,
    date: selectedDate,
  })
    .select("date startTime endTime duration status")
    .sort({ startTime: 1 });
  const availableSlots = matchingSlots.filter(slot => slot.status === "available");
  const slots = availableSlots.filter(slot =>
    isFutureSlot(slot.date, slot.startTime),
  );
  const pastAvailableSlots = availableSlots.length - slots.length;

  res.status(200).json({
    success: true,
    doctorId,
    date,
    totalSlots: matchingSlots.length,
    totalAvailableSlots: slots.length,
    pastAvailableSlots,
    bookedSlots: matchingSlots.filter(slot => slot.status === "booked").length,
    blockedSlots: matchingSlots.filter(slot => slot.status === "blocked").length,
    slots,
  });
});

// PATCH: Doctor blocks one available slot
export const blockAvailability = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid availability ID",
    });
  }

  const doctor = await Doctor.findOne({ user: req.user._id });

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor profile not found",
    });
  }

  // Atomic update: only an available slot owned by this doctor can be blocked.
  const slot = await Availability.findOneAndUpdate(
    {
      _id: req.params.id,
      doctor: doctor._id,
      status: "available",
    },
    { status: "blocked" },
    { new: true, runValidators: true },
  );

  if (!slot) {
    return res.status(404).json({
      success: false,
      message: "Available slot not found or it is already booked/blocked",
    });
  }

  res.status(200).json({
    success: true,
    message: "Availability slot blocked successfully",
    slot,
  });
});

// PATCH: Doctor makes a blocked slot available again
export const unblockAvailability = asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid availability ID",
    });
  }

  const doctor = await Doctor.findOne({ user: req.user._id });

  if (!doctor) {
    return res.status(404).json({
      success: false,
      message: "Doctor profile not found",
    });
  }

  const slot = await Availability.findOneAndUpdate(
    {
      _id: req.params.id,
      doctor: doctor._id,
      status: "blocked",
    },
    { status: "available" },
    { new: true, runValidators: true },
  );

  if (!slot) {
    return res.status(404).json({
      success: false,
      message: "Blocked slot not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Availability slot unblocked successfully",
    slot,
  });
});
