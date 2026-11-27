import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import toast from "react-hot-toast";
import { authService } from "../../services/authService";
import { getErrorMessage } from "../../services/api";

export default function VerifyEmail() {
  const { token } = useParams();
  const [state, setState] = useState({ loading: true, error: "" });
  const [email, setEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setState({ loading: false, error: "Request a new verification link using your registration email address." });
      return undefined;
    }

    let active = true;
    authService.verifyEmail(token)
      .then(() => {
        if (active) setState({ loading: false, error: "" });
      })
      .catch(error => {
        if (!active) return;
        const message = getErrorMessage(error);
        setState({ loading: false, error: message });
        toast.error(message);
      });
    return () => { active = false; };
  }, [token]);

  const resend = async event => {
    event.preventDefault();
    setResending(true);
    setResendMessage("");
    try {
      const response = await authService.resendVerificationEmail(email);
      setResendMessage(response.data?.message || "If the account needs verification, a new link will be sent.");
    } catch (error) {
      setResendMessage(getErrorMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-visual"><div className="auth-brand"><div className="brand-mark"><HeartPulse /></div><strong>MediConnect</strong></div><div className="auth-visual-copy"><span className="eyebrow light">ACCOUNT SECURITY</span><h1>Verify your<br /><em>email.</em></h1><p>Email verification protects your MediConnect account.</p></div><div className="visual-footer">SECURE ACCOUNT ACCESS</div></section>
      <section className="auth-form-side">
        <div className="auth-card">
          <span className="eyebrow">EMAIL VERIFICATION</span>
          <h2>{state.loading ? "Verifying your email…" : state.error ? "Verification failed" : "Email verified"}</h2>
          <p className="muted">{state.loading ? "Please wait while we validate your link." : state.error || "Your email is verified. You can now sign in."}</p>
          {!state.loading && state.error && <form className="auth-card" onSubmit={resend}>
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} required/></label>
            <button className="btn btn-primary btn-full" disabled={resending}>{resending ? "Sending…" : "Resend verification link"}</button>
            {resendMessage && <p className="muted" role="status">{resendMessage}</p>}
          </form>}
          {!state.loading && <Link className="btn btn-primary btn-full" to="/login">Continue to sign in</Link>}
        </div>
      </section>
    </div>
  );
}
