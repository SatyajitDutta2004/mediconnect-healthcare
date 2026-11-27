import Notification from "../models/Notification.js";
import asyncHandler from "../utils/asyncHandler.js";

// GET MY NOTIFICATIONS
export const getMyNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));

  const filter = { user: req.user._id };

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .populate("relatedAppointment")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Notification.countDocuments(filter),

    Notification.countDocuments({
      ...filter,
      isRead: false,
    }),
  ]);

  res.status(200).json({
    success: true,
    total,
    unreadCount,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    notifications,
  });
});

// MARK ONE NOTIFICATION AS READ
export const markNotificationAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    {
      _id: req.params.id,
      user: req.user._id,
    },
    {
      isRead: true,
      readAt: new Date(),
    },
    { new: true, runValidators: true },
  );

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: "Notification not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Notification marked as read",
    notification,
  });
});

// MARK ALL NOTIFICATIONS AS READ
export const markAllNotificationsAsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    {
      user: req.user._id,
      isRead: false,
    },
    {
      $set: {
        isRead: true,
        readAt: new Date(),
      },
    },
  );

  res.status(200).json({
    success: true,
    message: "All notifications marked as read",
    modifiedCount: result.modifiedCount,
  });
});

// DELETE ONE NOTIFICATION
export const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });

  if (!notification) {
    return res.status(404).json({
      success: false,
      message: "Notification not found",
    });
  }

  res.status(200).json({
    success: true,
    message: "Notification deleted successfully",
  });
});

// ADMIN: GET ALL NOTIFICATIONS
export const getAllNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

  const [notifications, total] = await Promise.all([
    Notification.find()
      .populate("user", "name email role")
      .populate("relatedAppointment")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),

    Notification.countDocuments(),
  ]);

  res.status(200).json({
    success: true,
    total,
    currentPage: page,
    totalPages: Math.ceil(total / limit),
    notifications,
  });
});
