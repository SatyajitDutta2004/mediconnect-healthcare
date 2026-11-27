import { useCallback, useEffect, useState } from "react";
import { Pencil, Star, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import { getErrorMessage } from "../services/api";
import { healthService } from "../services/healthService";

export default function MyReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState("");
  const [form, setForm] = useState({ rating: 5, comment: "" });
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setLoadError("");
    try {
      const result = await healthService.myReviews();
      if (!Array.isArray(result?.reviews)) {
        throw new Error("The server returned an invalid reviews response.");
      }
      setReviews(result.reviews);
    } catch (error) {
      setLoadError(getErrorMessage(error));
      throw error;
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true).catch(error => toast.error(getErrorMessage(error)));
  }, [load]);

  const startEdit = review => {
    setEditing(review._id);
    setForm({ rating: review.rating, comment: review.comment || "" });
  };

  const save = async event => {
    event.preventDefault();
    try {
      await healthService.updateReview(editing, { rating: Number(form.rating), comment: form.comment });
      toast.success("Review updated.");
      setEditing("");
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const remove = async id => {
    if (!window.confirm("Delete this review?")) return;
    try {
      await healthService.deleteReview(id);
      toast.success("Review deleted.");
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">YOUR FEEDBACK</span><h1>My reviews</h1><p>Manage feedback you have shared after completed appointments.</p></div></div>
    <section className="panel">
      {loading ? <div className="loading-line">Loading reviews…</div> : loadError ? (
        <div className="empty-state" role="alert">
          <h3>Unable to load your reviews</h3>
          <p>{loadError}</p>
          <button className="btn btn-small btn-primary" type="button" onClick={() => load(true).catch(error => toast.error(getErrorMessage(error)))}>
            Try again
          </button>
        </div>
      ) : reviews.length ? <div className="stack-list">
        {reviews.map(review => <article className="list-card" key={review._id}>
          <div className="list-card-main">
            <h3>Dr. {review.doctor?.user?.name || "Your doctor"}</h3>
            <p><Star size={15}/> {review.rating}/5 · {review.doctor?.specialization || "Consultation"}</p>
            {editing === review._id ? <form className="form-grid" onSubmit={save}>
              <label>Rating<select value={form.rating} onChange={event => setForm(current => ({ ...current, rating: event.target.value }))}><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label>
              <label>Feedback<textarea rows="3" maxLength="1000" value={form.comment} onChange={event => setForm(current => ({ ...current, comment: event.target.value }))}/></label>
              <div className="form-actions"><button className="btn btn-primary" type="submit">Save review</button><button className="btn btn-ghost" type="button" onClick={() => setEditing("")}>Cancel</button></div>
            </form> : <p>{review.comment || "No written feedback."}</p>}
          </div>
          {editing !== review._id && <div className="action-row"><button className="btn btn-small btn-ghost" onClick={() => startEdit(review)}><Pencil size={14}/> Edit</button><button className="btn btn-small btn-ghost" onClick={() => remove(review._id)}><Trash2 size={14}/> Delete</button></div>}
        </article>)}
      </div> : <div><EmptyState title="No reviews yet" text="After a completed appointment, you can leave a review from your appointments page."/><div className="form-actions"><Link className="btn btn-primary" to="/appointments">View completed appointments</Link></div></div>}
    </section>
  </div>;
}
