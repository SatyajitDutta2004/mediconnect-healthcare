import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Star } from "lucide-react";
import toast from "react-hot-toast";
import EmptyState from "../../components/EmptyState";
import StatusBadge from "../../components/StatusBadge";
import { getErrorMessage } from "../../services/api";
import { healthService } from "../../services/healthService";

export default function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const result = await healthService.adminReviews({ page: 1, limit: 100 });
      setReviews(result?.reviews || []);
    } catch (error) {
      setLoadError(getErrorMessage(error));
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const moderate = async review => {
    setBusyId(review._id);
    try {
      await healthService.moderateReview(review._id, !review.isVisible);
      toast.success(review.isVisible ? "Review hidden from public listings." : "Review made visible.");
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">ADMINISTRATION</span><h1>Review moderation</h1><p>Moderate patient feedback shown on doctor listings.</p></div></div>
    <section className="panel">
      <div className="panel-heading"><div><h2>Patient reviews</h2><p>{reviews.length} review(s)</p></div><button className="btn btn-small btn-ghost" type="button" disabled={loading} onClick={load}>Refresh</button></div>
      {loading ? <div className="loading-line">Loading reviews…</div> : loadError ? <div className="empty-state" role="alert"><h3>Unable to load reviews</h3><p>{loadError}</p><button className="btn btn-small btn-primary" type="button" onClick={load}>Try again</button></div> : reviews.length ? <div className="table-wrap"><table><thead><tr><th>Doctor</th><th>Patient</th><th>Rating & feedback</th><th>Visibility</th><th>Action</th></tr></thead><tbody>
        {reviews.map(review => <tr key={review._id}>
          <td>{review.doctor?.user?.name || "Doctor"}<small className="table-sub">{review.doctor?.specialization || ""}</small></td>
          <td>{review.patient?.user?.name || "Patient"}</td>
          <td><strong><Star size={14}/> {review.rating}/5</strong><small className="table-sub">{review.comment || "No written feedback."}</small></td>
          <td><StatusBadge status={review.isVisible ? "visible" : "hidden"}/></td>
          <td><button className="btn btn-small btn-ghost" disabled={busyId === review._id} onClick={() => moderate(review)}>{review.isVisible ? <EyeOff size={14}/> : <Eye size={14}/>} {review.isVisible ? "Hide" : "Show"}</button></td>
        </tr>)}
      </tbody></table></div> : <EmptyState title="No reviews to moderate" text="Reviews appear here after a patient submits feedback for a completed appointment. No sample reviews are created automatically."/>}
    </section>
  </div>;
}
