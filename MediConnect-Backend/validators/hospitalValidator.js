import { body } from "express-validator";

export const createHospitalValidator = [
  body("name").isString().trim().isLength({ min: 2, max: 150 }),
  body("registrationNumber").isString().trim().notEmpty().isLength({ max: 100 }),
  body("email").isEmail().normalizeEmail(),
  body("phone").isString().trim().matches(/^[0-9+()\-\s]{7,20}$/),
  body("address").isObject(),
  body("address.city").isString().trim().notEmpty().isLength({ max: 100 }),
  body("address.state").isString().trim().notEmpty().isLength({ max: 100 }),
  body("website").optional({ values: "falsy" }).isURL(),
  body("description").optional().isString().isLength({ max: 2000 }),
  body("facilities").optional().isArray(),
  body("facilities.*").optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body("logo").optional({ values: "falsy" }).isURL(),
];

export const updateHospitalValidator = [
  body("name").optional().isString().trim().isLength({ min: 2, max: 150 }),
  body("email").optional().isEmail().normalizeEmail(),
  body("phone").optional().isString().trim().matches(/^[0-9+()\-\s]{7,20}$/),
  body("website").optional({ values: "falsy" }).isURL(),
  body("address").optional().isObject(),
  body("address.city").optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body("address.state").optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body("description").optional().isString().isLength({ max: 2000 }),
  body("facilities").optional().isArray(),
  body("facilities.*").optional().isString().trim().notEmpty().isLength({ max: 100 }),
  body("logo").optional({ values: "falsy" }).isURL(),
];