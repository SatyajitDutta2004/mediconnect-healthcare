import cron from "node-cron";

import Appointment from "../models/Appointment.js";
import { createNotification } from "./notificationService.js";
import { sendEmail } from "./emailService.js";
import { getUtcDateTime } from "../utils/appointmentTime.js";

const getAppointmentDateTime = (appointment) => {
  const date = new Date(appointment.appointmentDate).toISOString().slice(0, 10);
  return getUtcDateTime(date, appointment.startTime);
};

const sendReminder = async (appointment, reminderType) => {
  const patientUser = appointment.patient?.user;
  const doctorUser = appointment.doctor?.user;

  const title =
    reminderType === "24h"
      ? "Appointment Reminder - Tomorrow"
      : "Appointment Reminder - In One Hour";

  const message =
    reminderType === "24h"
      ? `Your appointment is scheduled for tomorrow at ${appointment.startTime}.`
      : `Your appointment is scheduled in approximately one hour at ${appointment.startTime}.`;

  const recipients = [patientUser, doctorUser].filter(Boolean);

  for (const recipient of recipients) {
    await createNotification({
      userId: recipient._id,
      title,
      message,
      type: "reminder",
      appointmentId: appointment._id,
    });

    if (recipient.email) {
      await sendEmail({
        to: recipient.email,
        subject: title,
        text: message,
      });
    }
  }
};

const processAppointmentReminders = async () => {
  const appointments = await Appointment.find({
    status: "confirmed",
  })
    .populate({
      path: "patient",
      populate: { path: "user", select: "name email" },
    })
    .populate({
      path: "doctor",
      populate: { path: "user", select: "name email" },
    });

  const now = new Date();

  for (const appointment of appointments) {
    const scheduledAt = getAppointmentDateTime(appointment);
    const minutesRemaining =
      (scheduledAt.getTime() - now.getTime()) / (1000 * 60);

    // 24-hour reminder window
    if (
      minutesRemaining > 1435 &&
      minutesRemaining <= 1440 &&
      !appointment.reminder24hSent
    ) {
      const locked = await Appointment.findOneAndUpdate(
        {
          _id: appointment._id,
          reminder24hSent: false,
          status: "confirmed",
        },
        { $set: { reminder24hSent: true } },
        { new: true },
      );

      if (locked) {
        try {
          await sendReminder(appointment, "24h");
        } catch (error) {
          console.error("24-hour reminder failed:", error.message);
        }
      }
    }

    // 1-hour reminder window
    if (
      minutesRemaining > 55 &&
      minutesRemaining <= 60 &&
      !appointment.reminder1hSent
    ) {
      const locked = await Appointment.findOneAndUpdate(
        {
          _id: appointment._id,
          reminder1hSent: false,
          status: "confirmed",
        },
        { $set: { reminder1hSent: true } },
        { new: true },
      );

      if (locked) {
        try {
          await sendReminder(appointment, "1h");
        } catch (error) {
          console.error("1-hour reminder failed:", error.message);
        }
      }
    }
  }
};

export const startReminderScheduler = () => {
  cron.schedule("*/5 * * * *", async () => {
    try {
      await processAppointmentReminders();
    } catch (error) {
      console.error("Reminder scheduler error:", error.message);
    }
  });

  console.log("Appointment reminder scheduler started.");
};
