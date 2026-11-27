import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Search, MapPin, Stethoscope, Star } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { healthService } from "../services/healthService";
import { getErrorMessage } from "../services/api";
import EmptyState from "../components/EmptyState";

export default function Doctors() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageInfo, setPageInfo] = useState({ pages: 1, total: 0 });

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      healthService.doctors({ page, limit: 10, ...(search.trim() ? { search: search.trim() } : {}) })
        .then(result => {
          if (!active) return;
          const rows = result?.doctors || result?.data?.doctors || [];
          setDoctors(Array.isArray(rows) ? rows : []);
          setPageInfo({
            pages: Math.max(result?.pages || result?.data?.pages || 1, 1),
            total: result?.total || result?.data?.total || 0,
          });
        })
        .catch(error => { if (active) toast.error(getErrorMessage(error)); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [page, search]);

  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">CARE DIRECTORY</span><h1>Find your doctor</h1><p>Explore healthcare professionals and find the right care for you.</p></div></div>
      <div className="search-panel"><Search size={19}/><input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search by doctor name, speciality or hospital…" /></div>
      <p className="tiny-note">{pageInfo.total} approved doctor(s) available. Showing up to 10 per page.</p>
      {loading ? <div className="loading-line">Finding healthcare professionals…</div> : doctors.length ? <div className="doctor-grid">
        {doctors.map(d => <article className="doctor-card" key={d._id}>
          <div className="doctor-avatar"><Stethoscope size={27}/></div>
          <div className="doctor-main"><h3>{d.name || d.user?.name || "Doctor"}</h3><span className="doctor-speciality">{d.specialization || "General physician"}</span><p><MapPin size={14}/> {d.hospital?.name || d.address || "MediConnect network"}</p><p><Star size={14}/> {d.averageRating ? d.averageRating.toFixed(1) : "New"} <span className="muted">· {d.totalReviews || 0} review(s) · {d.experience ? `${d.experience} years experience` : "Experience not listed"}</span></p></div>
          {user?.role === "patient" && (
            <button
              className="btn btn-primary"
              onClick={() =>
                navigate(`/appointments?doctorId=${encodeURIComponent(d._id)}`)
              }
            >
              Book appointment
            </button>
          )}
        </article>)}
      </div> : <EmptyState title="No doctors found" text="Try a different name or speciality, or ask an administrator to add approved doctors."/>}
      {!loading && pageInfo.pages > 1 && <div className="consultation-pagination">
        <button className="btn btn-small btn-ghost" disabled={page <= 1} onClick={() => setPage(current => current - 1)}><ChevronLeft size={15}/> Previous</button>
        <span>Page {page} of {pageInfo.pages}</span>
        <button className="btn btn-small btn-ghost" disabled={page >= pageInfo.pages} onClick={() => setPage(current => current + 1)}>Next <ChevronRight size={15}/></button>
      </div>}
    </div>
  );
}
