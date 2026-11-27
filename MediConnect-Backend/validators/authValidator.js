import { body } from "express-validator";

export const registerValidator = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Name is required")
    .isLength({ min: 2, max: 80 })
    .withMessage("Name must contain 2 to 80 characters"),

  body("email")
    .trim()
    .isEmail()
    .withMessage("Please enter a valid email")
    .normalizeEmail(),

  body("phone")
    .optional()
    .trim()
    .matches(/^[0-9+()\-\s]{7,20}$/)
    .withMessage("Please enter a valid phone number"),

  body("password")
    .isString()
    .isLength({ min: 8, max: 72 })
    .withMessage("Password must contain 8 to 72 characters"),

  body("role")
    .optional()
    .isIn(["patient", "doctor"])
    .withMessage("Role must be patient or doctor"),

  body("specialization")
    .if(body("role").equals("doctor"))
    .trim()
    .notEmpty()
    .withMessage("Doctor specialization is required"),

  body("qualification")
    .if(body("role").equals("doctor"))
    .isArray({ min: 1 })
    .withMessage("At least one qualification is required"),

  body("experience")
    .if(body("role").equals("doctor"))
    .isFloat({ min: 0 })
    .withMessage("Valid doctor experience is required"),

  body("consultationFee")
    .if(body("role").equals("doctor"))
    .isFloat({ min: 0 })
    .withMessage("Valid consultation fee is required"),

  body("licenseNumber")
    .if(body("role").equals("doctor"))
    .trim()
    .notEmpty()
    .withMessage("Doctor license number is required"),
];

export const loginValidator = [
  body("email")
    .trim()
    .isEmail()
    .withMessage("Please enter a valid email")
    .normalizeEmail(),

  body("password").notEmpty().withMessage("Password is required"),
];

export const forgotPasswordValidator = [
  body("email")
    .trim()
    .isEmail()
    .withMessage("Please enter a valid email")
    .normalizeEmail(),
];

export const resetPasswordValidator = [
  body("password")
    .isString()
    .isLength({ min: 8, max: 72 })
    .withMessage("Password must contain 8 to 72 characters"),
];

export const changePasswordValidator = [
  body("currentPassword")
    .notEmpty()
    .withMessage("Current password is required"),

  body("newPassword")
    .isString()
    .isLength({ min: 8, max: 72 })
    .withMessage("New password must contain 8 to 72 characters"),
];
