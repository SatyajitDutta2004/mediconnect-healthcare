import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity, Bell, Building2, CalendarDays, ClipboardList, FileText, HeartPulse,
  LayoutDashboard, LogOut, Menu, Search, ShieldCheck, UserRound, Video, X
} from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const role = user?.role || "patient";

  const links = [
    { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
    ...(role === "patient" ? [{ to: "/doctors", label: "Find a doctor", icon: Search }] : []),
    ...(role === "patient" ? [{ to: "/reviews", label: "My reviews", icon: ShieldCheck }] : []),
    { to: "/appointments", label: "Appointments", icon: CalendarDays },
    ...(role === "doctor" ? [{ to: "/clinical", label: "Clinical care", icon: ClipboardList }] : []),
    { to: "/consultations", label: role === "admin" ? "Consultations" : "Video visits", icon: Video },
    { to: "/notifications", label: "Notifications", icon: Bell },
    ...(role === "patient" ? [
      { to: "/records", label: "Medical records", icon: ClipboardList },
      { to: "/prescriptions", label: "Prescriptions", icon: FileText }
    ] : []),
    ...(role === "admin" ? [{ to: "/admin/doctors", label: "Doctor approvals", icon: ShieldCheck }] : []),
    ...(role === "admin" ? [{ to: "/admin/users", label: "User management", icon: UserRound }] : []),
    ...(role === "admin" ? [{ to: "/admin/facilities", label: "Hospitals & departments", icon: Building2 }] : []),
    ...(role === "admin" ? [{ to: "/admin/reviews", label: "Review moderation", icon: ShieldCheck }] : []),
    { to: "/profile", label: "My profile", icon: UserRound }
  ];

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><HeartPulse size={23} /></div>
          <div><strong>MediConnect</strong><span>CARE, CONNECTED</span></div>
          <button className="icon-button mobile-close" onClick={() => setOpen(false)}><X /></button>
        </div>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} onClick={() => setOpen(false)} className={({ isActive }) => isActive ? "nav-link active" : "nav-link"}>
              <Icon size={19} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Activity size={18} /></div>
            <strong>Need assistance?</strong>
            <p>Our care team is here to help you.</p>
            <a href="mailto:support@mediconnect.local">Contact support</a>
          </div>
          <button className="nav-link logout-link" onClick={handleLogout}><LogOut size={19} /><span>Sign out</span></button>
        </div>
      </aside>
      {open && <button className="sidebar-scrim" onClick={() => setOpen(false)} aria-label="Close menu" />}
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setOpen(true)}><Menu /></button>
          <div className="breadcrumb"><span>Workspace</span><b>/</b><strong> {role} portal</strong></div>
          <div className="topbar-right">
            <span className="secure-label"><ShieldCheck size={15} /> Secure portal</span>
            {user?.roles?.includes("patient") && user?.roles?.includes("admin") && (
              <Link
                className="btn btn-small btn-ghost"
                to={role === "admin" ? "/login" : "/admin/login"}
                state={{ role: role === "admin" ? "patient" : "admin" }}
              >
                Switch to {role === "admin" ? "patient" : "admin"}
              </Link>
            )}
            <div className="user-chip">
              <div className="avatar">{(user?.name || "U").slice(0, 1).toUpperCase()}{user?.profileImage && <img key={user.profileImage} src={user.profileImage} alt="" onError={event => { event.currentTarget.hidden = true; }}/>}</div>
              <div><strong>{user?.name || "User"}</strong><span>{role}</span></div>
            </div>
          </div>
        </header>
        <section className="page-content"><Outlet /></section>
      </main>
    </div>
  );
}
