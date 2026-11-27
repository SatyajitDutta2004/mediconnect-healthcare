import { useEffect, useState } from "react";
import { Download, FileText, Pill } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { healthService } from "../services/healthService";
import { getErrorMessage } from "../services/api";
import EmptyState from "../components/EmptyState";
import { downloadFile } from "../utils/downloadFile";

export default function Prescriptions() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    healthService.prescriptions()
      .then(result => {
        const list = result?.prescriptions || result?.data?.prescriptions || result || [];
        if (!Array.isArray(list)) {
          throw new Error("The server returned an invalid prescriptions response.");
        }
        if (active) setItems(list);
      })
      .catch(error => {
        if (active) setLoadError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [reloadKey]);

  const download = async item => {
    setBusyId(item._id);
    try {
      const response = await healthService.downloadPrescriptionPdf(item._id);
      downloadFile(response, `prescription-${item._id}.pdf`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };
  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">MEDICATION MANAGEMENT</span><h1>Prescriptions</h1><p>Review medication instructions shared by your doctor.</p></div></div>
    <section className="panel"><div className="panel-heading"><div><h2>Your prescriptions</h2><p>Medication and dosage details.</p></div><div className="panel-icon"><Pill/></div></div>
      {loading ? <div className="loading-line">Loading prescriptions…</div> : loadError ? (
        <div className="empty-state" role="alert">
          <h3>Unable to load prescriptions</h3>
          <p>{loadError}</p>
          <button className="btn btn-small btn-primary" type="button" onClick={() => setReloadKey(value => value + 1)}>Try again</button>
        </div>
      ) : items.length ? <div className="prescription-grid">{items.map(p => <article className="prescription-card" key={p._id}><div className="prescription-top"><div className="record-icon"><Pill/></div><span className="status-badge status-confirmed">Prescription</span></div><h3>{p.diagnosis || p.title || "Prescription"}</h3><p className="muted">Prescribed by {p.doctor?.name || p.doctor?.user?.name || "Your doctor"}</p><div className="medicine-list">{(p.medicines || p.medications || []).map((m,i) => <div key={i}><strong>{m.name || m.medicineName}</strong><span>{m.dosage || m.frequency || "Follow doctor's instructions"}</span></div>)}</div><small className="muted">{p.prescriptionDate || p.createdAt ? new Date(p.prescriptionDate || p.createdAt).toLocaleDateString() : ""}</small><button className="btn btn-small btn-primary" type="button" disabled={busyId === p._id} onClick={() => download(p)}><Download size={14}/>{busyId === p._id ? "Preparing…" : "Download PDF"}</button></article>)}</div> : <div><EmptyState title="No prescriptions available" text="Prescriptions from your doctor will appear here."/><div className="form-actions"><Link className="btn btn-primary" to="/appointments">View appointments</Link></div></div>}
    </section>
  </div>;
}
