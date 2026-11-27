import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Eye,
  EyeOff,
  HeartPulse,
  LockKeyhole,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { getErrorMessage } from "../../services/api";

const accountTypes = [
  { id: "patient", title: "Patient", subtitle: "Your care & appointments", Icon: UserRound },
  { id: "doctor", title: "Doctor", subtitle: "Your clinical workspace", Icon: Stethoscope },
  { id: "admin", title: "Admin", subtitle: "Manage the platform", Icon: ShieldCheck },
];

export default function Login({ forcedRole }) {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath = location.state?.from?.pathname || "";
  const initialRole = forcedRole || location.state?.role || (returnPath.startsWith("/admin")
    ? "admin"
    : returnPath === "/clinical"
      ? "doctor"
      : "patient");
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setSelectedRole(initialRole);
    setErrorMessage("");
  }, [initialRole]);

  const submit = async event => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage("");
    try {
      await login(form, selectedRole);
      toast.success(`Welcome to your ${selectedRole} workspace.`);
      navigate(returnPath || "/dashboard", { replace: true });
    } catch (error) {
      const message = getErrorMessage(error);
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="signin-shell">
      <aside className="signin-brand-panel">
        <Link className="signin-brand" to="/">
          <span className="signin-brand-mark"><HeartPulse size={24}/></span>
          <span><strong>MediConnect</strong><small>CARE, CONNECTED</small></span>
        </Link>
        <div className="signin-brand-copy">
          <span className="signin-kicker">HEALTHCARE, IN ONE PLACE</span>
          <h1>Better care starts with a better connection.</h1>
          <p>Appointments, clinical information, and care teams brought together in one secure workspace.</p>
        </div>
        <div className="signin-trust">
          <span className="signin-trust-icon"><LockKeyhole size={18}/></span>
          <span><strong>Secure access</strong><small>Use the account type assigned to your MediConnect profile.</small></span>
        </div>
        <div className="signin-brand-footer">PATIENTS <i/> DOCTORS <i/> CARE TEAMS</div>
      </aside>

      <section className="signin-main">
        <form className="signin-card" onSubmit={submit}>
          <div className="signin-mobile-brand">
            <span className="signin-brand-mark"><HeartPulse size={22}/></span>
            <strong>MediConnect</strong>
          </div>
          <div className="signin-heading">
            <span className="signin-kicker">WELCOME BACK</span>
            <h2>Sign in to continue</h2>
            <p>{forcedRole ? `Sign in to the ${forcedRole} workspace.` : "Select your workspace, then enter your account details."}</p>
          </div>

          {!forcedRole && <fieldset className="signin-role-picker">
            <legend>Choose your account type</legend>
            <div className="signin-role-options">
              {accountTypes.map(({ id, title, subtitle, Icon }) => (
                <button
                  className={`signin-role-option ${selectedRole === id ? "is-selected" : ""}`}
                  type="button"
                  key={id}
                  aria-pressed={selectedRole === id}
                  onClick={() => {
                    setSelectedRole(id);
                    setErrorMessage("");
                  }}
                >
                  <span className="signin-role-icon"><Icon size={19}/></span>
                  <span className="signin-role-copy"><strong>{title}</strong><small>{subtitle}</small></span>
                  <span className="signin-role-radio" aria-hidden="true"/>
                </button>
              ))}
            </div>
          </fieldset>}

          <label className="signin-field">
            <span>Email address</span>
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="name@example.com"
              value={form.email}
              onChange={event => {
                setForm(current => ({ ...current, email: event.target.value }));
                setErrorMessage("");
              }}
            />
          </label>

          <label className="signin-field">
            <span>Password</span>
            <span className="signin-password-input">
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={form.password}
                onChange={event => {
                  setForm(current => ({ ...current, password: event.target.value }));
                  setErrorMessage("");
                }}
              />
              <button
                className="signin-password-toggle"
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword(value => !value)}
              >
                {showPassword ? <EyeOff size={17}/> : <Eye size={17}/>}
              </button>
            </span>
          </label>

          <div className="signin-form-meta">
            <span><LockKeyhole size={14}/> Protected sign-in</span>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>

          {errorMessage && <p className="signin-error" role="alert">{errorMessage}</p>}

          <button className="signin-submit" type="submit" disabled={busy}>
            <span>{busy ? "Signing you in…" : `Continue as ${selectedRole}`}</span>
            {!busy && <ArrowRight size={18}/>}
          </button>

          {selectedRole === "patient" && (
            <Link className="signin-register-cta" to="/register">
              <span>New to MediConnect? Create a patient account</span>
              <ArrowRight size={17}/>
            </Link>
          )}

          {selectedRole === "admin" ? (
            <p className="signin-footer-note">Administrator access is limited to the configured account. <Link to={forcedRole ? "/login" : "/admin/login"}>{forcedRole ? "Use standard sign-in" : "Open admin sign-in"}</Link></p>
          ) : selectedRole === "patient" ? (
            <p className="signin-footer-note">Doctor accounts require administrator approval.</p>
          ) : (
            <p className="signin-footer-note">
              New {selectedRole}s can <Link to="/register">create an account</Link>. Doctor accounts require admin approval.
            </p>
          )}
        </form>
        <p className="signin-support">Need help? <a href="mailto:support@mediconnect.local">Contact MediConnect support</a></p>
      </section>
    </main>
  );
}
