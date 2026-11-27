import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [canResendVerification, setCanResendVerification] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    role: "patient",
    specialization: "",
    qualification: "",
    experience: "",
    consultationFee: "",
    licenseNumber: "",
  });
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrorMessage("");
    setCanResendVerification(false);
    try {
      const payload = { ...form };
      if (payload.role === "doctor") {
        payload.qualification = form.qualification
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        payload.experience = Number(form.experience);
        payload.consultationFee = Number(form.consultationFee);
      } else {
        delete payload.specialization;
        delete payload.qualification;
        delete payload.experience;
        delete payload.consultationFee;
        delete payload.licenseNumber;
      }

      const result = await register(payload);
      toast.success(result.message || "Check your email to verify your account before signing in.");
      navigate("/verify-email", { state: { email: form.email } });
    } catch (error) {
      const message = getErrorMessage(error);
      setErrorMessage(message);
      setCanResendVerification(
        error?.code === "ECONNABORTED" ||
        (error?.response?.status === 503 && /account (was created|already exists)/i.test(message)),
      );
      toast.error(message);
    }
    finally { setBusy(false); }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual">
        <div className="auth-brand"><div className="brand-mark"><HeartPulse /></div><strong>MediConnect</strong></div>
        <div className="auth-visual-copy"><span className="eyebrow light">YOUR HEALTH, IN ONE PLACE</span><h1>Start your<br /><em>care journey.</em></h1><p>Connect with trusted healthcare professionals and keep your care organised.</p></div>
        <div className="visual-footer">PERSON-CENTRED HEALTHCARE · SIMPLIFIED</div>
      </section>
      <section className="auth-form-side">
        <form className="auth-card" onSubmit={submit}>
          <span className="eyebrow">CREATE ACCOUNT</span><h2>Join MediConnect</h2><p className="muted">Set up your account in a few simple steps.</p>
          <label>Full name<input name="name" minLength="2" maxLength="80" required placeholder="Your full name" value={form.name} onChange={change} /></label>
          <label>Email address<input name="email" type="email" required placeholder="you@example.com" value={form.email} onChange={change} /></label>
          <label>Phone number<input name="phone" type="tel" minLength="7" maxLength="20" pattern="[0-9+() -]{7,20}" title="Use 7 to 20 digits, spaces, +, parentheses, or hyphens." required placeholder="Your phone number" value={form.phone} onChange={change} /></label>
          <label>Password<input name="password" type="password" minLength="8" maxLength="72" autoComplete="new-password" required placeholder="At least 8 characters" value={form.password} onChange={change} /></label>
          <label>Account type<select name="role" value={form.role} onChange={change}><option value="patient">Patient</option><option value="doctor">Doctor</option></select></label>
          {form.role === "doctor" && <>
            <label>Specialization<input name="specialization" required placeholder="e.g. Cardiology" value={form.specialization} onChange={change}/></label>
            <label>Qualifications<input name="qualification" required placeholder="Separate qualifications with commas" value={form.qualification} onChange={change}/></label>
            <label>Years of experience<input name="experience" type="number" min="0" step="any" required value={form.experience} onChange={change}/></label>
            <label>Consultation fee (INR)<input name="consultationFee" type="number" min="0" step="any" required value={form.consultationFee} onChange={change}/></label>
            <label className="full-field">Medical license number<input name="licenseNumber" required value={form.licenseNumber} onChange={change}/></label>
          </>}
          {errorMessage && <p className="signin-error" role="alert">{errorMessage}</p>}
          <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Creating account and sending verification email…" : "Create account"}</button>
          {canResendVerification && <p className="auth-switch">Your account may already exist. <Link to="/verify-email" state={{ email: form.email }}>Resend verification</Link> before registering again.</p>}
          <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
          <p className="auth-switch"><Link to="/verify-email">Resend email verification</Link></p>
          <p className="tiny-note">Doctor accounts may require administrator approval before accessing doctor features.</p>
        </form>
      </section>
    </div>
  );
}
