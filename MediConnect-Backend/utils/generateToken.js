import jwt from "jsonwebtoken";

const generateToken = (userId, tokenVersion = 0, activeRole) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign({ id: userId, tokenVersion, activeRole }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  });
};

export default generateToken;
