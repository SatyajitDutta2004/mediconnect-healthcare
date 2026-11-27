import { body } from "express-validator";

export const createPrescriptionValidator = [
  body("appointmentId").isMongoId(),
  body("diagnosis").isString().trim().notEmpty().isLength({ max: 2000 }),
  body("medicines").isArray({ min: 1, max: 50 }),
  body("medicines.*.medicineName").isString().trim().notEmpty().isLength({ max: 150 }),
  body("medicines.*.dosage").isString().trim().notEmpty().isLength({ max: 100 }),
  body("medicines.*.frequency").isString().trim().notEmpty().isLength({ max: 100 }),
  body("medicines.*.duration").isString().trim().notEmpty().isLength({ max: 100 }),
  body("medicines.*.instructions").optional().isString().trim().isLength({ max: 500 }),
  body("advice").optional().isString().trim().isLength({ max: 2000 }),
  body("followUpDate")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("Follow-up date must be a valid date"),
];