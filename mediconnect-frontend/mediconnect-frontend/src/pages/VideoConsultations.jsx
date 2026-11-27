import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Play,
  RefreshCw,
  Video,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import EmptyState from "../components/EmptyState";
import StatusBadge from "../components/StatusBadge";
import { getErrorMessage } from "../services/api";
import { healthService } from "../services/healthService";
import "../styles/consultations.css";

const getRows = (result, key) =>
  result?.[key] || result?.data?.[key] || [];

const getPersonName = (person, fallback) =>
  person?.user?.name || person?.name || fallback;

const getAppointmentId = (consultation) =>
  consultation.appointment?._id || consultation.appointment;

function ConsultationCard({ consultation, role, busyId, onAction }) {
  const appointment = consultation.appointment;
  const otherPerson = role === "doctor"
    ? getPersonName(consultation.patient, "Patient")
    : getPersonName(consultation.doctor, "Doctor");
  const date = consultation.scheduledAt
    ? new Date(consultation.scheduledAt).toLocaleString()
    : appointment?.appointmentDate
      ? new Date(appointment.appointmentDate).toLocaleDateString()
      : "Schedule not available";

  return (
    <article className="consultation-card">
      <div className="consultation-card-top">
        <div className="consultation-icon"><Video size={20} /></div>
        <StatusBadge status={consultation.status} />
      </div>
      <h3>{role === "admin" ? "Video consultation" : otherPerson}</h3>
      {role === "admin" && <p className="consultation-participants">
        {getPersonName(consultation.patient, "Patient")} with {getPersonName(consultation.doctor, "Doctor")}
      </p>}
      {role !== "admin" && <p className="consultation-participants">
        {role === "doctor" ? "Patient visit" : "Doctor visit"}
      </p>}
      <div className="consultation-meta">
        <span><CalendarClock size={15} />{date}</span>
        {appointment?.startTime && <span>{appointment.startTime}{appointment.endTime ? ` – ${appointment.endTime}` : ""}</span>}
      </div>
      {consultation.status === "scheduled" && role === "patient" && (
        <p className="consultation-note">Your doctor will start the call when they are ready.</p>
      )}
      {role === "doctor" && consultation.status === "scheduled" && (
        <div className="action-row consultation-actions">
          <button
            className="btn btn-small btn-primary"
            disabled={busyId === consultation._id}
            onClick={() => onAction("start", consultation)}
          >
            <Play size={14} /> Start call
          </button>
          <button
            className="btn btn-small btn-ghost"
            disabled={busyId === consultation._id}
            onClick={() => onAction("cancel", consultation)}
          >
            <XCircle size={14} /> Cancel
          </button>
        </div>
      )}
      {role === "doctor" && consultation.status === "ongoing" && (
        <div className="action-row consultation-actions">
          <a className="btn btn-small btn-primary" href={consultation.meetingLink} target="_blank" rel="noopener noreferrer">
            <Video size={14} /> Join call <ExternalLink size={13} />
          </a>
          <button
            className="btn btn-small btn-ghost"
            disabled={busyId === consultation._id}
            onClick={() => onAction("complete", consultation)}
          >
            <CheckCircle2 size={14} /> Complete
          </button>
        </div>
      )}
      {role === "patient" && consultation.status === "ongoing" && (
        <div className="consultation-actions">
          <a className="btn btn-small btn-primary" href={consultation.meetingLink} target="_blank" rel="noopener noreferrer">
            <Video size={14} /> Join call <ExternalLink size={13} />
          </a>
        </div>
      )}
      {consultation.status === "completed" && consultation.endedAt && (
        <p className="consultation-note">Completed {new Date(consultation.endedAt).toLocaleString()}</p>
      )}
      {consultation.status === "cancelled" && consultation.cancellationReason && (
        <p className="consultation-note">Reason: {consultation.cancellationReason}</p>
      )}
    </article>
  );
}

export default function VideoConsultations() {
  const { user } = useAuth();
  const role = user?.role || "patient";
  const [consultations, setConsultations] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState({ currentPage: 1, totalPages: 1, total: 0 });
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (hasLoadedRef.current) setRefreshing(true);
      else setLoading(true);
      setLoadError("");
      try {
        if (role === "admin") {
          const result = await healthService.adminConsultations({
            page,
            limit: 10,
            ...(statusFilter ? { status: statusFilter } : {}),
          });
          if (!active) return;
          setConsultations(getRows(result, "consultations"));
          setPageInfo({
            currentPage: result?.currentPage || page,
            totalPages: Math.max(result?.totalPages || 1, 1),
            total: result?.totalConsultations || 0,
          });
          setAppointments([]);
        } else if (role === "doctor") {
          const [consultationResult, appointmentResult] = await Promise.all([
            healthService.doctorConsultations(),
            healthService.doctorAppointments(),
          ]);
          if (!active) return;
          setConsultations(getRows(consultationResult, "consultations"));
          setAppointments(getRows(appointmentResult, "appointments"));
        } else {
          const result = await healthService.myConsultations();
          if (!active) return;
          setConsultations(getRows(result, "consultations"));
          setAppointments([]);
        }
      } catch (error) {
        if (active) {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (active) {
          hasLoadedRef.current = true;
          setLoading(false);
          setRefreshing(false);
        }
      }
    };
    load();
    return () => { active = false; };
  }, [role, page, statusFilter, reloadKey]);

  useEffect(() => {
    if (role !== "patient") return undefined;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        setReloadKey(value => value + 1);
      }
    }, 15000);

    return () => window.clearInterval(intervalId);
  }, [role]);

  const existingAppointmentIds = useMemo(
    () => new Set(consultations.map(item => String(getAppointmentId(item)))),
    [consultations],
  );
  const confirmedAppointments = appointments.filter(
    appointment =>
      appointment.status === "confirmed" &&
      !existingAppointmentIds.has(String(appointment._id)),
  );

  const performAction = async (action, consultation) => {
    if (action === "cancel" && !window.confirm("Cancel this video consultation?")) return;
    const reason = action === "cancel"
      ? window.prompt("Cancellation reason (optional):") ?? undefined
      : undefined;
    if (action === "cancel" && reason === undefined) return;

    const callWindow = action === "start" ? window.open("about:blank", "_blank") : null;
    if (callWindow) callWindow.opener = null;
    setBusyId(consultation._id);
    try {
      if (action === "start") {
        const result = await healthService.startConsultation(consultation._id);
        const meetingLink = result?.data?.consultation?.meetingLink;
        if (callWindow && meetingLink) {
          callWindow.location.replace(meetingLink);
        } else {
          callWindow?.close();
        }
      }
      if (action === "complete") await healthService.completeConsultation(consultation._id);
      if (action === "cancel") await healthService.cancelConsultation(consultation._id, reason);
      toast.success(
        action === "start" ? "Call started. If the video room did not open, use Join call."
          : action === "complete" ? "Consultation completed."
            : "Consultation cancelled.",
      );
      setReloadKey(value => value + 1);
    } catch (error) {
      callWindow?.close();
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  const createConsultation = async (appointment) => {
    setBusyId(appointment._id);
    try {
      await healthService.createConsultation(appointment._id);
      toast.success("Video consultation created.");
      setReloadKey(value => value + 1);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  const heading = role === "admin" ? "Consultation oversight" : "Video visits";
  const description = role === "admin"
    ? "Review video consultation schedules and status. Patient call links are not exposed in the admin view."
    : role === "doctor"
      ? "Create secure video rooms for confirmed appointments and manage your calls."
      : "Join your scheduled appointment when your doctor starts the video call.";

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><span className="eyebrow">{role === "admin" ? "ADMINISTRATION" : "REMOTE CARE"}</span><h1>{heading}</h1><p>{description}</p></div>
      </div>

      {role === "doctor" && (
        <section className="panel">
          <div className="panel-heading">
            <div><h2>Create a video consultation</h2><p>Only confirmed appointments can be scheduled for a call.</p></div>
            <div className="panel-icon"><Video size={19} /></div>
          </div>
          {loading ? <div className="loading-line">Loading confirmed appointments…</div> : confirmedAppointments.length ? (
            <div className="table-wrap"><table><thead><tr><th>Patient</th><th>Date & time</th><th>Reason</th><th></th></tr></thead><tbody>
              {confirmedAppointments.map(appointment => (
                <tr key={appointment._id}>
                  <td>{getPersonName(appointment.patient, "Patient")}</td>
                  <td>{appointment.appointmentDate ? new Date(appointment.appointmentDate).toLocaleDateString() : "—"} {appointment.startTime || ""}</td>
                  <td>{appointment.reason || "Consultation"}</td>
                  <td><button className="btn btn-small btn-primary" disabled={busyId === appointment._id} onClick={() => createConsultation(appointment)}>
                    <Video size={14} /> {busyId === appointment._id ? "Creating…" : "Create call"}
                  </button></td>
                </tr>
              ))}
            </tbody></table></div>
          ) : <EmptyState title="No appointments need a video room" text="Confirmed appointments without an existing consultation will appear here." />}
        </section>
      )}

      <section className="panel">
        <div className="panel-heading">
          <div><h2>{role === "admin" ? "All consultations" : "Your consultations"}</h2><p>{role === "admin" ? `${pageInfo.total} consultation(s)` : `${consultations.length} consultation(s)`}</p></div>
          <div className="consultation-tools">
            {role === "admin" && (
              <label className="consultation-filter">Status
                <select value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setPage(1); }}>
                  <option value="">All statuses</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            )}
            <button className="btn btn-small btn-ghost" type="button" disabled={refreshing} onClick={() => setReloadKey(value => value + 1)}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
        {loadError && consultations.length > 0 && (
          <div className="empty-state" role="alert">
            <p>{loadError}</p>
            <button className="btn btn-small btn-primary" type="button" onClick={() => setReloadKey(value => value + 1)}>
              Try again
            </button>
          </div>
        )}
        {loading ? <div className="loading-line">Loading consultations…</div> : consultations.length ? (
          <div className="consultation-grid">
            {consultations.map(consultation => (
              <ConsultationCard
                key={consultation._id}
                consultation={consultation}
                role={role}
                busyId={busyId}
                onAction={performAction}
              />
            ))}
          </div>
        ) : loadError ? (
          <div className="empty-state" role="alert">
            <h3>Unable to load consultations</h3>
            <p>{loadError}</p>
            <button className="btn btn-small btn-primary" type="button" onClick={() => setReloadKey(value => value + 1)}>
              Try again
            </button>
          </div>
        ) : role === "patient" ? (
          <div>
            <EmptyState title="No video consultations scheduled" text="A video visit appears here after your doctor creates a call for a confirmed appointment." />
            <div className="form-actions"><Link className="btn btn-primary" to="/appointments">View appointments</Link></div>
          </div>
        ) : <EmptyState title="No video consultations yet" text={role === "admin" ? "Consultations appear here after a doctor creates a video room for a confirmed appointment." : "Create a video room from a confirmed appointment."} />}
        {role === "admin" && pageInfo.totalPages > 1 && (
          <div className="consultation-pagination">
            <button className="btn btn-small btn-ghost" disabled={page <= 1} onClick={() => setPage(current => current - 1)}><ChevronLeft size={15} /> Previous</button>
            <span>Page {pageInfo.currentPage} of {pageInfo.totalPages}</span>
            <button className="btn btn-small btn-ghost" disabled={page >= pageInfo.totalPages} onClick={() => setPage(current => current + 1)}>Next <ChevronRight size={15} /></button>
          </div>
        )}
      </section>
    </div>
  );
}
