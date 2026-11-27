import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    resourceType: {
      type: String,
      required: true,
      enum: ["user", "doctor", "appointment", "hospital", "department", "review"],
    },
    resourceId: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      default: "",
      maxlength: 64,
    },
    userAgent: {
      type: String,
      default: "",
      maxlength: 300,
    },
  },
  { timestamps: true },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ resourceType: 1, resourceId: 1, createdAt: -1 });

auditLogSchema.statics.recordAction = function ({
  actor,
  action,
  resourceType,
  resourceId,
  metadata = {},
  request,
}) {
  return this.create({
    actor,
    action,
    resourceType,
    resourceId: String(resourceId),
    metadata,
    ipAddress: request?.ip || "",
    userAgent: request?.get?.("user-agent")?.slice(0, 300) || "",
  });
};

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;