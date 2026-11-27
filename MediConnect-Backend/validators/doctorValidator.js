import { body } from "express-validator";

const isDoctorRole = (_value, { req }) => req.body.role === "doctor";

export const managedUserValidator = [
  body("name").isString().trim().isLength({ min: 2, max: 80 }),
  body("email").isEmail().normalizeEmail(),
  body("phone").optional({ values: "falsy" }).isString().trim().matches(/^[0-9+()\-\s]{7,20}$/),
  body("password").isString().isLength({ min: 12, max: 72 }),
  body("role").isIn(["patient", "doctor"]),
  body("specialization").if(isDoctorRole).isString().trim().notEmpty().isLength({ max: 120 }),
  body("qualification")
    .if(isDoctorRole)
    .custom(value => Array.isArray(value)
      ? value.length > 0 && value.every(item => typeof item === "string" && item.trim())
      : typeof value === "string" && value.split(",").some(item => item.trim()))
    .withMessage("Provide at least one doctor qualification"),
  body("experience").if(isDoctorRole).isFloat({ min: 0 }),
  body("consultationFee").if(isDoctorRole).isFloat({ min: 0 }),
  body("licenseNumber").if(isDoctorRole).isString().trim().notEmpty().isLength({ max: 100 }),
];

export const doctorProfileValidator = [
  body("specialization").optional().isString().trim().notEmpty().isLength({ max: 120 }),
  body("qualification").optional().isArray({ min: 1 }),
  body("qualification.*").optional().isString().trim().notEmpty().isLength({ max: 120 }),
  body("experience").optional().isFloat({ min: 0 }),
  body("consultationFee").optional().isFloat({ min: 0 }),
  body("biography").optional().isString().isLength({ max: 3000 }),
  body("languages").optional().isArray(),
  body("languages.*").optional().isString().trim().notEmpty().isLength({ max: 60 }),
  body("profileImage").optional({ values: "falsy" }).isURL(),
];