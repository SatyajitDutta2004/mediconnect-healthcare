import api, { getData } from "./api";

const list = async (url, params) => getData(await api.get(url, { params }));
const create = async (url, body) => getData(await api.post(url, body));

export const healthService = {
  doctors: (params) => list("/doctors", params),
  doctor: (id) => list(`/doctors/${id}`),
  myAppointments: () => list("/appointments/my"),
  doctorAppointments: () => list("/appointments/doctor/my"),
  adminAppointments: (params) => list("/appointments/admin/all", params),
  createAdminAppointment: (body) => create("/appointments/admin", body),
  cancelAdminAppointment: (id, cancellationReason) => api.patch(`/appointments/admin/${id}/cancel`, { cancellationReason }),
  myConsultations: () => list("/consultations/my"),
  doctorConsultations: () => list("/consultations/doctor/my"),
  adminConsultations: (params) => list("/consultations/admin/all", params),
  createConsultation: (appointmentId) =>
    api.post("/consultations", { appointmentId }),
  startConsultation: (id) => api.patch(`/consultations/${id}/start`),
  completeConsultation: (id) => api.patch(`/consultations/${id}/complete`),
  cancelConsultation: (id, cancellationReason) =>
    api.patch(`/consultations/${id}/cancel`, { cancellationReason }),
  notifications: (params) => list("/notifications/my", params),
  adminNotifications: (params) => list("/notifications/admin/all", params),
  markNotificationRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => api.patch("/notifications/read-all"),
  deleteNotification: (id) => api.delete(`/notifications/${id}`),
  doctorReviews: (doctorId, params) => list(`/reviews/doctor/${doctorId}`, params),
  myReviews: () => list("/reviews/my"),
  createReview: (body) => create("/reviews", body),
  updateReview: (id, body) => api.put(`/reviews/${id}`, body),
  deleteReview: (id) => api.delete(`/reviews/${id}`),
  adminReviews: (params) => list("/reviews/admin/all", params),
  moderateReview: (id, isVisible) => api.patch(`/reviews/admin/${id}/moderate`, { isVisible }),
  doctorAvailability: (doctorId, date) =>
    list(`/availability/doctor/${doctorId}`, { date }),
  createAvailability: (body) => create("/availability", body),
  createAppointment: (body) => create("/appointments", body),
  updateAppointmentStatus: (id, status) =>
    api.patch(`/appointments/${id}/status`, { status }),
  cancelAppointment: (id) => api.patch(`/appointments/${id}/cancel`),
  rescheduleAppointment: (id, availabilityId) =>
    api.patch(`/appointments/${id}/reschedule`, { availabilityId }),
  medicalRecords: () => list("/medical-records/my"),
  patientMedicalRecords: (patientId) => list(`/medical-records/patient/${patientId}`),
  createMedicalRecord: (body) => create("/medical-records", body),
  prescriptions: () => list("/prescriptions/my"),
  patientPrescriptions: (patientId) => list(`/prescriptions/patient/${patientId}`),
  createPrescription: (body) => create("/prescriptions", body),
  uploadMedicalReport: (recordId, file) => {
    const formData = new FormData();
    formData.append("report", file);
    return api.post(`/files/medical-records/${recordId}/upload`, formData);
  },
  downloadMedicalReport: (recordId) =>
    api.get(`/files/medical-records/${recordId}/download`, { responseType: "blob" }),
  downloadPrescriptionPdf: (id) =>
    api.get(`/files/prescriptions/${id}/pdf`, { responseType: "blob" }),
  patientProfile: () => list("/patients/profile"),
  updateUserProfile: (body) => api.put("/auth/profile", body),
  updatePatientProfile: (body) => api.put("/patients/profile", body),
  doctorProfile: () => list("/doctors/profile/me"),
  updateDoctorProfile: (body) => api.put("/doctors/profile/me", body),
  adminDashboard: async () => {
    const result = await list("/admin/dashboard");
    return result?.dashboard || result;
  },
  adminAuditLogs: (params) => list("/admin/dashboard/audit-logs", params),
  adminDoctors: () => list("/admin/doctors/pending"),
  adminUsers: (params) => list("/admin/users", params),
  createManagedUser: (body) => create("/admin/users", body),
  updateUserStatus: (id, isActive) => api.patch(`/admin/users/${id}/status`, { isActive }),
  hospitals: (params) => list("/hospitals", params),
  createHospital: (body) => create("/hospitals", body),
  updateHospital: (id, body) => api.put(`/hospitals/${id}`, body),
  deactivateHospital: (id) => api.patch(`/hospitals/${id}/deactivate`),
  hospitalDepartments: (hospitalId) => list(`/departments/hospital/${hospitalId}`),
  createDepartment: (body) => create("/departments", body),
  updateDepartment: (id, body) => api.put(`/departments/${id}`, body),
  deactivateDepartment: (id) => api.patch(`/departments/${id}/deactivate`),
  assignDoctorToHospital: (body) => api.put("/hospitals/assign-doctor", body),
  approveDoctor: (id) =>
    api.patch(`/admin/doctors/${id}/approval`, { approvalStatus: "approved" }),
  rejectDoctor: (id, rejectionReason) =>
    api.patch(`/admin/doctors/${id}/approval`, {
      approvalStatus: "rejected",
      rejectionReason,
    }),
};

export async function createPaymentOrder(appointmentId) {
  return getData(await api.post("/payments/create-order", { appointmentId }));
}

export async function verifyPayment(payload) {
  return getData(await api.post("/payments/verify", payload));
}
