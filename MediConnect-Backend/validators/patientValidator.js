import { body } from "express-validator";

export const updatePatientValidator = [
  body("dateOfBirth")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("Date of birth must be a valid date"),
  body("gender")
    .optional()
    .isIn(["male", "female", "other", "prefer_not_to_say"]),
  body("bloodGroup")
    .optional()
    .isIn(["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", ""]),
  body("address").optional().isObject(),
  body("address.street").optional().isString().trim().isLength({ max: 200 }),
  body("address.city").optional().isString().trim().isLength({ max: 100 }),
  body("address.state").optional().isString().trim().isLength({ max: 100 }),
  body("address.country").optional().isString().trim().isLength({ max: 100 }),
  body("address.postalCode").optional().isString().trim().isLength({ max: 20 }),
  body("emergencyContact").optional().isObject(),
  body("emergencyContact.name").optional().isString().trim().isLength({ max: 80 }),
  body("emergencyContact.relationship").optional().isString().trim().isLength({ max: 60 }),
  body("emergencyContact.phone")
    .optional({ values: "falsy" })
    .isString()
    .trim()
    .matches(/^[0-9+()\-\s]{7,20}$/),
  body("allergies").optional().isArray({ max: 100 }),
  body("allergies.*").optional().isString().trim().isLength({ max: 200 }),
  body("medicalConditions").optional().isArray({ max: 100 }),
  body("medicalConditions.*").optional().isString().trim().isLength({ max: 200 }),
  body("profileImage").optional({ values: "falsy" }).isURL(),
];