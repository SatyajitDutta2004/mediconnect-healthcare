import { body } from "express-validator";

export const bookAppointmentValidator = [
  body("availabilityId")
    .isMongoId()
    .withMessage("Please provide a valid availability ID"),
  body("reason")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Appointment reason is required")
    .isLength({ max: 500 })
    .withMessage("Appointment reason must be 500 characters or fewer"),
  body("notes")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Appointment notes must be 1000 characters or fewer"),
];

export const adminBookAppointmentValidator = [
  body("patientUserId")
    .isMongoId()
    .withMessage("Please select a valid patient"),
  body("availabilityId")
    .isMongoId()
    .withMessage("Please select a valid available time slot"),
  body("reason")
    .isString()
    .trim()
    .notEmpty()
    .withMessage("Appointment reason is required")
    .isLength({ max: 500 })
    .withMessage("Appointment reason must be 500 characters or fewer"),
  body("notes")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Appointment notes must be 1000 characters or fewer"),
];

export const rescheduleAppointmentValidator = [
  body("availabilityId")
    .isMongoId()
    .withMessage("Please provide a valid availability ID"),
];