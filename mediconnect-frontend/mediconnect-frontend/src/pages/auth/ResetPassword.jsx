import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { HeartPulse } from "lucide-react";
import { authService } from "../../services/authService";
import { getErrorMessage } from "../../services/api";

export default function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (password !== confirmation) {
      toast.error("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const response = await authService.resetPassword(token, password);
      toast.success(response.data?.message || "Password reset. Please sign in.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual"><div className="auth-brand"><div className="brand-mark"><HeartPulse /></div><strong>MediConnect</strong></div><div className="auth-visual-copy"><span className="eyebrow light">ACCOUNT RECOVERY</span><h1>Choose a<br /><em>new password.</em></h1><p>Use at least eight characters. Reset links expire after 15 minutes.</p></div><div className="visual-footer">SECURE ACCOUNT RECOVERY</div></section>
      <section className="auth-form-side">
        <form className="auth-card" onSubmit={submit}>
          <span className="eyebrow">NEW PASSWORD</span><h2>Reset your password</h2>
          <label>New password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={password} onChange={event => setPassword(event.target.value)} /></label>
          <label>Confirm password<input type="password" autoComplete="new-password" minLength={8} maxLength={72} required value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
          <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Updating…" : "Save new password"}</button>
          <p className="auth-switch"><Link to="/login">Return to sign in</Link></p>
        </form>
      </section>
    </div>
  );
}
