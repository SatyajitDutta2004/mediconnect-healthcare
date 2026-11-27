import { useEffect, useState } from "react";
import { Activity, Building2, CalendarCheck, Clock3, CreditCard, FileText, HeartPulse, MessageSquare, Star, Stethoscope, Users } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { healthService } from "../services/healthService";
import { getErrorMessage } from "../services/api";
import StatCard from "../components/StatCard";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";
import toast from "react-hot-toast";

export default function Dashboard() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const role = user?.role || "patient";

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (role === "patient") {
          const result = await healthService.myAppointments();
          const rows = result?.appointments || result?.data?.appointments || result || [];
          if (active) setAppointments(Array.isArray(rows) ? rows : []);
        } else if (role === "doctor") {
          const result = await healthService.doctorAppointments();
          const rows = result?.appointments || result?.data?.appointments || result || [];
          if (active) setAppointments(Array.isArray(rows) ? rows : []);
        } else {
          const [result, auditResult] = await Promise.all([
            healthService.adminDashboard(),
            healthService.adminAuditLogs({ limit: 5 }),
          ]);
          if (active) {
            setStats({
              totalPatients: result?.users?.patients ?? 0,
              totalDoctors: result?.users?.doctors ?? 0,
              totalAppointments: result?.appointments?.total ?? 0,
              pendingDoctors: result?.doctors?.pending ?? 0,
              pendingAppointments: result?.appointments?.pending ?? 0,
              hospitals: result?.hospitals ?? 0,
              departments: result?.departments ?? 0,
              consultations: result?.consultations ?? 0,
              payments: result?.payments?.successful ?? 0,
              revenue: result?.payments?.totalRevenue ?? 0,
              reviews: result?.reviews ?? 0,
              medicalRecords: result?.medicalRecords ?? 0,
              prescriptions: result?.prescriptions ?? 0,
            });
            setAppointments(result?.recentAppointments || []);
            setAuditLogs(auditResult?.logs || []);
          }
        }
      } catch (error) {
        if (active) toast.error(getErrorMessage(error));
      } finally { if (active) setLoading(false); }
    };
    load();
    return () => { active = false; };
  }, [role]);

  const upcoming = appointments.filter(a => ["confirmed", "pending"].includes(String(a.status).toLowerCase())).slice(0, 5);
  const title = role === "doctor" ? "Your clinical workspace" : role === "admin" ? "Platform overview" : "Your health overview";

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><span className="eyebrow">THURSDAY, YOUR HEALTH MATTERS</span><h1>{title}</h1><p>Good to see you, {user?.name?.split(" ")[0] || "there"}. Here's what's happening today.</p></div>
        <div className="heading-mark"><HeartPulse size={23} /><span>Care, connected</span></div>
      </div>
      {role === "patient" && <div className="welcome-banner"><div><span>YOUR CARE JOURNEY</span><h2>Small steps today. Better health tomorrow.</h2><p>Keep your appointments and health information in one convenient place.</p></div><div className="banner-art"><HeartPulse size={72} /></div></div>}
      <div className="stats-grid">
        {role === "admin" ? <>
          <StatCard label="Total patients" value={stats?.totalPatients ?? "—"} helper="Registered patients" icon={Users}/>
          <StatCard label="Total doctors" value={stats?.totalDoctors ?? "—"} helper="Healthcare professionals" icon={Stethoscope} tone="blue"/>
          <StatCard label="Appointments" value={stats?.totalAppointments ?? "—"} helper="Across the platform" icon={CalendarCheck} tone="violet"/>
          <StatCard label="Pending approvals" value={stats?.pendingDoctors ?? "—"} helper="Requires review" icon={Clock3} tone="amber"/>
          <StatCard label="Pending appointments" value={stats?.pendingAppointments ?? "—"} helper="Awaiting a decision" icon={Clock3}/>
          <StatCard label="Hospitals" value={stats?.hospitals ?? "—"} helper="Active facilities" icon={Building2} tone="blue"/>
          <StatCard label="Departments" value={stats?.departments ?? "—"} helper="Across active facilities" icon={Building2}/>
          <StatCard label="Consultations" value={stats?.consultations ?? "—"} helper="Video visits" icon={MessageSquare} tone="violet"/>
          <StatCard label="Successful payments" value={stats?.payments ?? "—"} helper={`₹${Number(stats?.revenue || 0).toLocaleString("en-IN")} total revenue`} icon={CreditCard} tone="amber"/>
          <StatCard label="Patient reviews" value={stats?.reviews ?? "—"} helper="Submitted feedback" icon={Star}/>
          <StatCard label="Medical records" value={stats?.medicalRecords ?? "—"} helper="Care documents" icon={FileText} tone="blue"/>
          <StatCard label="Prescriptions" value={stats?.prescriptions ?? "—"} helper="Issued prescriptions" icon={FileText} tone="violet"/>
        </> : <>
          <StatCard label="Total appointments" value={appointments.length} helper="All your appointments" icon={CalendarCheck}/>
          <StatCard label="Upcoming" value={upcoming.length} helper="Pending or confirmed" icon={Clock3} tone="blue"/>
          <StatCard label="Completed" value={appointments.filter(a => a.status === "completed").length} helper="Completed visits" icon={Activity} tone="violet"/>
          <StatCard label="Health records" value="View records" helper="Your care history" icon={FileText} tone="amber"/>
        </>}
      </div>
      <section className="panel">
        <div className="panel-heading"><div><h2>{role === "admin" ? "Recent platform appointments" : role === "doctor" ? "Recent appointments" : "Your appointments"}</h2><p>Stay up to date with your care schedule.</p></div><a className="text-link" href="/appointments">View all</a></div>
        {loading ? <div className="loading-line">Loading your information…</div> : upcoming.length ? (
          <div className="table-wrap"><table><thead><tr><th>Appointment</th><th>{role === "doctor" ? "Patient" : role === "admin" ? "Patient / doctor" : "Doctor"}</th><th>Date & time</th><th>Status</th></tr></thead><tbody>
            {upcoming.map((item) => <tr key={item._id}><td><strong>{item.reason || item.type || "Consultation"}</strong><small className="table-sub">{item._id}</small></td><td>{role === "doctor" ? item.patient?.user?.name || "Patient" : role === "admin" ? `${item.patient?.user?.name || "Patient"} / ${item.doctor?.user?.name || "Doctor"}` : item.doctor?.name || item.doctor?.user?.name || "Doctor"}</td><td>{item.appointmentDate ? new Date(item.appointmentDate).toLocaleDateString(undefined, { timeZone: "UTC" }) : item.date ? new Date(item.date).toLocaleDateString() : "—"}<small className="table-sub">{item.startTime && item.endTime ? `${item.startTime} – ${item.endTime}` : ""}</small></td><td><StatusBadge status={item.status}/></td></tr>)}
          </tbody></table></div>
        ) : <EmptyState title="No appointments yet" text="Your upcoming appointments will appear here once booked." />}
      </section>
      {role === "admin" && <section className="panel">
        <div className="panel-heading"><div><h2>Recent administrator activity</h2><p>Auditable changes made to managed accounts and appointments.</p></div></div>
        {loading ? <div className="loading-line">Loading activity…</div> : auditLogs.length ? (
          <div className="table-wrap"><table><thead><tr><th>Action</th><th>Administrator</th><th>Resource</th><th>Time</th></tr></thead><tbody>
            {auditLogs.map(log => <tr key={log._id}><td>{log.action}</td><td>{log.actor?.name || "Administrator"}</td><td>{log.resourceType} · {log.resourceId}</td><td>{new Date(log.createdAt).toLocaleString()}</td></tr>)}
          </tbody></table></div>
        ) : <EmptyState title="No activity recorded yet" text="Administrator account, doctor and appointment changes will appear here."/>}
      </section>}
    </div>
  );
}
