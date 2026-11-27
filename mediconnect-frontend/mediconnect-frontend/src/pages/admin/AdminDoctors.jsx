import { useEffect, useState } from "react";
import { ShieldCheck, UserCheck, UserX } from "lucide-react";
import toast from "react-hot-toast";
import { healthService } from "../../services/healthService";
import { getErrorMessage } from "../../services/api";
import EmptyState from "../../components/EmptyState";
import StatusBadge from "../../components/StatusBadge";

export default function AdminDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const refresh = async () => {
    const result = await healthService.adminDoctors();
    const list = result?.doctors || result?.data?.doctors || result || [];
    setDoctors(Array.isArray(list) ? list : []);
  };
  useEffect(() => { refresh().catch(e => toast.error(getErrorMessage(e))).finally(() => setLoading(false)); }, []);
  const action = async (doctor, approve) => {
    const rejectionReason = approve
      ? ""
      : window.prompt("Enter a reason for rejecting this doctor application:");
    if (!approve && !rejectionReason?.trim()) return;

    setBusyId(doctor._id);
    try {
      if (approve) await healthService.approveDoctor(doctor._id);
      else await healthService.rejectDoctor(doctor._id, rejectionReason.trim());
      toast.success(approve ? "Doctor approved" : "Doctor rejected");
      await refresh();
    } catch (e) { toast.error(getErrorMessage(e)); }
    finally { setBusyId(""); }
  };
  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">ADMINISTRATION</span><h1>Doctor approvals</h1><p>Review professional registrations before granting platform access.</p></div></div>
    <section className="panel"><div className="panel-heading"><div><h2>Doctor applications</h2><p>Review pending healthcare professional accounts.</p></div><div className="panel-icon"><ShieldCheck/></div></div>
      {loading ? <div className="loading-line">Loading applications…</div> : doctors.length ? <div className="table-wrap"><table><thead><tr><th>Doctor</th><th>Speciality</th><th>Qualification</th><th>Status</th><th>Review</th></tr></thead><tbody>
        {doctors.map(d => <tr key={d._id}><td><strong>{d.user?.name || d.name || "Doctor"}</strong><small className="table-sub">{d.user?.email || d.email || ""}</small></td><td>{d.specialization || "—"}</td><td>{Array.isArray(d.qualification) ? d.qualification.join(", ") : d.qualification || "—"}</td><td><StatusBadge status={d.approvalStatus || d.status || (d.isApproved ? "approved" : "pending")}/></td><td><div className="action-row"><button className="btn btn-small btn-primary" disabled={busyId === d._id} onClick={() => action(d,true)}><UserCheck size={15}/> Approve</button><button className="btn btn-small btn-ghost" disabled={busyId === d._id} onClick={() => action(d,false)}><UserX size={15}/> Reject</button></div></td></tr>)}
      </tbody></table></div> : <EmptyState title="No doctor applications" text="New doctor registrations will appear here for review."/>}
    </section>
  </div>;
}
