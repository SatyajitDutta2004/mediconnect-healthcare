import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { HeartPulse } from "lucide-react";
import { authService } from "../../services/authService";
import { getErrorMessage } from "../../services/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await authService.forgotPassword(email);
      setSubmitted(true);
      toast.success(response.data?.message || "If an account exists, reset instructions were sent.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual"><div className="auth-brand"><div className="brand-mark"><HeartPulse /></div><strong>MediConnect</strong></div><div className="auth-visual-copy"><span className="eyebrow light">ACCOUNT RECOVERY</span><h1>Back to<br /><em>better care.</em></h1><p>We will send a time-limited password reset link if the account exists.</p></div><div className="visual-footer">SECURE ACCOUNT RECOVERY</div></section>
      <section className="auth-form-side">
        <form className="auth-card" onSubmit={submit}>
          <span className="eyebrow">RESET PASSWORD</span><h2>Forgot your password?</h2>
          <p className="muted">{submitted ? "Check your inbox for a password reset link." : "Enter your account email and we’ll send reset instructions."}</p>
          {!submitted && <label>Email address<input type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>}
          {!submitted && <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>}
          <p className="auth-switch"><Link to="/login">Return to sign in</Link></p>
        </form>
      </section>
    </div>
  );
}
