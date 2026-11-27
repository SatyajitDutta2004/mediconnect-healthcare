import { useCallback, useEffect, useState } from "react";
import { Bell, Check, ChevronLeft, ChevronRight, CreditCard, FileText, RefreshCw, Trash2, Video } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import EmptyState from "../components/EmptyState";
import { getErrorMessage } from "../services/api";
import { healthService } from "../services/healthService";

export default function Notifications() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState({ unreadCount: 0, totalPages: 1 });

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setLoadError("");
    try {
      const result = isAdmin
        ? await healthService.adminNotifications({ page, limit: 10 })
        : await healthService.notifications({ page, limit: 10 });
      setNotifications(result?.notifications || []);
      setPageInfo({
        unreadCount: isAdmin ? (result?.total || 0) : (result?.unreadCount || 0),
        totalPages: Math.max(result?.totalPages || 1, 1),
      });
    } catch (error) {
      setLoadError(getErrorMessage(error));
      if (!silent) toast.error(getErrorMessage(error));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, isAdmin]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (!document.hidden) load(true);
    }, 60000);
    return () => window.clearInterval(intervalId);
  }, [load]);

  const runAction = async (id, action) => {
    setBusyId(id || "all");
    try {
      if (action === "read") await healthService.markNotificationRead(id);
      if (action === "delete") await healthService.deleteNotification(id);
      if (action === "read-all") await healthService.markAllNotificationsRead();
      toast.success(action === "delete" ? "Notification deleted." : "Notifications updated.");
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  const notificationIcon = type => {
    if (type === "payment") return CreditCard;
    if (type === "prescription") return FileText;
    if (type === "consultation") return Video;
    return Bell;
  };

  return (
    <div className="page-stack">
      <div className="page-heading">
        <div><span className="eyebrow">YOUR UPDATES</span><h1>Notifications</h1><p>Appointment reminders and updates about your care.</p></div>
      </div>
      <section className="panel">
        <div className="panel-heading">
          <div><h2>{isAdmin ? "Platform notifications" : "Inbox"}</h2><p>{pageInfo.unreadCount} {isAdmin ? "notification(s) across all users" : "unread notification(s)"}</p></div>
          <div className="consultation-tools">
            {!isAdmin && <button className="btn btn-small btn-ghost" type="button" disabled={!pageInfo.unreadCount || busyId === "all"} onClick={() => runAction("", "read-all")}>
              <Check size={14} /> Mark all read
            </button>}
            <button className="btn btn-small btn-ghost" type="button" disabled={loading} onClick={() => load()}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
        </div>
        {loading ? <div className="loading-line">Loading notifications…</div> : loadError ? (
          <div className="empty-state" role="alert">
            <h3>Unable to load notifications</h3>
            <p>{loadError}</p>
            <button className="btn btn-small btn-primary" type="button" onClick={load}>Try again</button>
          </div>
        ) : notifications.length ? (
          <div className="record-list">
            {notifications.map(item => {
              const Icon = notificationIcon(item.type);
              return (
                <article className={`record-item ${item.isRead ? "" : "notification-unread"}`} key={item._id}>
                  <div className="record-icon"><Icon size={18}/></div>
                  <div className="record-info">
                    <strong>{item.title}</strong>
                    <span>{item.message}</span>
                    <small>{new Date(item.createdAt).toLocaleString()} · {item.type}{isAdmin && item.user ? ` · ${item.user.name} (${item.user.role})` : ""}</small>
                  </div>
                  {item.relatedAppointment && <Link className="btn btn-small btn-ghost" to={item.type === "consultation" ? "/consultations" : "/appointments"} title={item.type === "consultation" ? "View video consultation" : "View related appointment"} onClick={() => { if (!isAdmin && !item.isRead) runAction(item._id, "read"); }}>{item.type === "consultation" ? "View call" : "View appointment"}</Link>}
                  {!isAdmin && !item.isRead && <button className="btn btn-small btn-ghost" type="button" title="Mark as read" disabled={busyId === item._id} onClick={() => runAction(item._id, "read")}><Check size={14}/></button>}
                  {!isAdmin && <button className="btn btn-small btn-ghost" type="button" title="Delete notification" disabled={busyId === item._id} onClick={() => runAction(item._id, "delete")}><Trash2 size={14}/></button>}
                </article>
              );
            })}
          </div>
        ) : <><EmptyState title="No notifications" text="New appointment and care updates will appear here."/><div className="form-actions"><Link className="btn btn-primary" to="/appointments">View appointments</Link></div></>}
        {pageInfo.totalPages > 1 && <div className="consultation-pagination">
          <button className="btn btn-small btn-ghost" disabled={page <= 1} onClick={() => setPage(current => current - 1)}><ChevronLeft size={15}/> Previous</button>
          <span>Page {page} of {pageInfo.totalPages}</span>
          <button className="btn btn-small btn-ghost" disabled={page >= pageInfo.totalPages} onClick={() => setPage(current => current + 1)}>Next <ChevronRight size={15}/></button>
        </div>}
      </section>
    </div>
  );
}
