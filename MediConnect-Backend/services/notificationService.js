import Notification from "../models/Notification.js";

export const createNotification = async ({
  userId,
  title,
  message,
  type = "system",
  appointmentId = null,
  session,
}) => {
  if (!userId) {
    throw new Error("Notification user ID is required");
  }

  const notification = {
    user: userId,
    title,
    message,
    type,
    relatedAppointment: appointmentId,
  };

  if (session) {
    const [createdNotification] = await Notification.create([notification], { session });
    return createdNotification;
  }

  return await Notification.create(notification);
};
