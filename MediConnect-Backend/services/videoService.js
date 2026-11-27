import crypto from "crypto";
import ApiError from "../utils/ApiError.js";
import { getUtcDateTime } from "../utils/appointmentTime.js";

export const createVideoMeeting = (appointment) => {
  const [hours, minutes] = appointment.startTime.split(":").map(Number);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    throw new ApiError(400, "Appointment has an invalid start time");
  }

  const roomName = `MediConnect-${crypto.randomBytes(12).toString("hex")}`;
  const appointmentDate = new Date(appointment.appointmentDate);
  if (Number.isNaN(appointmentDate.getTime())) {
    throw new ApiError(400, "Appointment has an invalid date");
  }
  const scheduledAt = getUtcDateTime(
    appointmentDate.toISOString().slice(0, 10),
    appointment.startTime,
  );

  const meetingDomain = process.env.JITSI_DOMAIN?.trim() || "meet.jit.si";
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*$/i.test(meetingDomain)) {
    throw new ApiError(503, "Video meeting domain is not configured correctly");
  }

  return {
    roomName,
    meetingLink: `https://${meetingDomain}/${roomName}`,
    scheduledAt,
  };
};