import axios from "axios";
import { API_URL } from "../config/env";

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" }
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("mediconnect_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("mediconnect_token");
      localStorage.removeItem("mediconnect_user");
      if (!window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export const getData = (response) =>
  response?.data?.data ?? response?.data?.user ?? response?.data;

export const getErrorMessage = (error) => {
  if (error?.code === "ECONNABORTED") {
    return "Registration timed out while waiting for the server. Your account may already exist; use Resend verification before trying again.";
  }
  const validationErrors = error?.response?.data?.errors;
  if (Array.isArray(validationErrors) && validationErrors.length) {
    return validationErrors
      .map(({ field, message }) => `${field}: ${message}`)
      .join("; ");
  }
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.request && !error?.response) {
    return `Cannot reach the API at ${API_URL}. In development, ensure the backend is running and VITE_API_PROXY_TARGET is correct. In production, verify the backend is deployed and accepts this frontend origin.`;
  }
  return error?.message || "Something went wrong";
};

export default api;
