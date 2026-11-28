// Imports
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import fileRoutes from "./routes/fileRoutes.js";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import paymentRoutes from "./routes/paymentRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import { apiLimiter } from "./middlewareres/rateLimitMiddleware.js";
import notFoundMiddleware from "./middlewareres/notFoundMiddleware.js";
import errorMiddleware from "./middlewareres/errorMiddleware.js";
import patientRoutes from "./routes/patientRoutes.js";
import doctorRoutes from "./routes/doctorRoutes.js";
// Express application
import adminRoutes from "./routes/adminRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import hospitalRoutes from "./routes/hospitalRoutes.js";
import departmentRoutes from "./routes/departmentRoutes.js";
import availabilityRoutes from "./routes/availabilityRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import prescriptionRoutes from "./routes/prescriptionRoutes.js";
import medicalRecordRoutes from "./routes/medicalRecordRoutes.js";
import consultationRoutes from "./routes/consultationRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
const app = express();
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);

if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error("TRUST_PROXY_HOPS must be a non-negative integer");
}

if (trustProxyHops > 0) {
  app.set("trust proxy", trustProxyHops);
}

const configuredFrontendOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedFrontendOrigins = new Set(
  [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://mediconnect-healthcare-mediconnect.vercel.app",
    "https://mediconnect-healthcare-mediconnect-seven.vercel.app",
    ...configuredFrontendOrigins,
  ].map((origin) => {
    try {
      return new URL(origin).origin;
    } catch {
      return null;
    }
  }).filter(Boolean),
);
const vercelPreviewHostname =
  /^mediconnect-healthcare-mediconnect(?:-[a-z0-9-]+)?\.vercel\.app$/;

const isAllowedFrontendOrigin = (origin) => {
  if (!origin || allowedFrontendOrigins.has(origin)) {
    return true;
  }

  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      vercelPreviewHostname.test(url.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
};

// Security and parsing middleware
app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      callback(null, isAllowedFrontendOrigin(origin));
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use("/api", apiLimiter);

// Welcome API
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Welcome to MediConnect Healthcare API",
    version: "1.0.0",
    status: "Running",
  });
});

// Health API
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "MediConnect API is healthy",
  });
});

// Database status
app.get("/api/v1/db-status", (req, res) => {
  const states = {
    0: "Disconnected",
    1: "Connected",
    2: "Connecting",
    3: "Disconnecting",
  };

  const state = mongoose.connection.readyState;

  res.status(state === 1 ? 200 : 503).json({
    success: state === 1,
    database: states[state] || "Unknown",
    databaseName: mongoose.connection.name || null,
  });
});

// Authentication routes
app.use("/api/v1/auth", authRoutes);

// Patient and doctor routes
app.use("/api/v1/patients", patientRoutes);
app.use("/api/v1/doctors", doctorRoutes);
app.use("/api/v1/hospitals", hospitalRoutes);
app.use("/api/v1/departments", departmentRoutes);
app.use("/api/v1/availability", availabilityRoutes);
app.use("/api/v1/appointments", appointmentRoutes);
app.use("/api/v1/prescriptions", prescriptionRoutes);
app.use("/api/v1/medical-records", medicalRecordRoutes);
app.use("/api/v1/consultations", consultationRoutes);
app.use("/api/v1/notifications", notificationRoutes);
app.use("/api/v1/reviews", reviewRoutes);
app.use("/api/v1/payments", paymentRoutes);
app.use("/api/v1/admin/dashboard", dashboardRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/files", fileRoutes);
// 404 and error handling
app.use(notFoundMiddleware);
app.use(errorMiddleware);
export default app;
