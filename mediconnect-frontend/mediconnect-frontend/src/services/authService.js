import api, { getData } from "./api";

export const authService = {
  async login(payload) {
    const response = await api.post("/auth/login", payload);
    return response.data;
  },
  async register(payload) {
    const response = await api.post("/auth/register", payload, { timeout: 25_000 });
    return response.data;
  },
  async me() {
    const response = await api.get("/auth/me");
    return getData(response);
  },
  async logout() {
    return api.post("/auth/logout");
  },
  async forgotPassword(email) {
    return api.post("/auth/forgot-password", { email });
  },
  async resetPassword(token, password) {
    return api.put(`/auth/reset-password/${encodeURIComponent(token)}`, { password });
  },
  async verifyEmail(token) {
    return api.post(`/auth/verify-email/${encodeURIComponent(token)}`);
  },
  async resendVerificationEmail(email) {
    return api.post("/auth/resend-verification", { email });
  },
  async changePassword(payload) {
    return api.put("/auth/change-password", payload);
  }
};
