import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./layouts/AppLayout";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import VerifyEmail from "./pages/auth/VerifyEmail";
import Dashboard from "./pages/Dashboard";
import Doctors from "./pages/Doctors";
import Appointments from "./pages/Appointments";
import MedicalRecords from "./pages/MedicalRecords";
import Prescriptions from "./pages/Prescriptions";
import Profile from "./pages/Profile";
import AdminDoctors from "./pages/admin/AdminDoctors";
import VideoConsultations from "./pages/VideoConsultations";
import Notifications from "./pages/Notifications";
import ClinicalCare from "./pages/ClinicalCare";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminFacilities from "./pages/admin/AdminFacilities";
import AdminReviews from "./pages/admin/AdminReviews";
import MyReviews from "./pages/MyReviews";
import NotFound from "./pages/NotFound";

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="screen-loader">Loading MediConnect…</div>;
  return <Navigate to={user ? "/dashboard" : "/login"} replace />;
}

export default function App() {
  return (
    <>
      <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin/login" element={<Login forcedRole="admin" />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/verify-email/:token?" element={<VerifyEmail />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/appointments" element={<Appointments />} />
            <Route element={<ProtectedRoute roles={["patient"]} />}>
              <Route path="/records" element={<MedicalRecords />} />
              <Route path="/prescriptions" element={<Prescriptions />} />
            </Route>
            <Route path="/profile" element={<Profile />} />
            <Route element={<ProtectedRoute roles={["patient"]} />}>
              <Route path="/reviews" element={<MyReviews />} />
            </Route>
            <Route path="/consultations" element={<VideoConsultations />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route element={<ProtectedRoute roles={["doctor"]} />}>
              <Route path="/clinical" element={<ClinicalCare />} />
            </Route>
            <Route element={<ProtectedRoute roles={["admin"]} />}>
              <Route path="/admin/doctors" element={<AdminDoctors />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/facilities" element={<AdminFacilities />} />
              <Route path="/admin/reviews" element={<AdminReviews />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
}
