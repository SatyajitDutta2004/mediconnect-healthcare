import { useCallback, useEffect, useState } from "react";
import { FileText, CalendarDays, Download, Upload } from "lucide-react";
import toast from "react-hot-toast";
import { Link } from "react-router-dom";
import { healthService } from "../services/healthService";
import { getErrorMessage } from "../services/api";
import EmptyState from "../components/EmptyState";
import { downloadFile } from "../utils/downloadFile";

export default function MedicalRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [loadError, setLoadError] = useState("");

  const loadRecords = useCallback(async () => {
    setLoadError("");
    try {
      const result = await healthService.medicalRecords();
      const list = result?.medicalRecords || result?.records;
      if (!Array.isArray(list)) {
        throw new Error("The server returned an invalid medical records response.");
      }
      setRecords(list);
    } catch (error) {
      setLoadError(getErrorMessage(error));
      throw error;
    }
  }, []);

  useEffect(() => {
    loadRecords()
      .catch(error => toast.error(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, [loadRecords]);

  const uploadReport = async (recordId, file) => {
    if (!file) return;
    setBusyId(recordId);
    try {
      await healthService.uploadMedicalReport(recordId, file);
      toast.success("Medical report uploaded.");
      await loadRecords();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  const downloadReport = async record => {
    setBusyId(record._id);
    try {
      const response = await healthService.downloadMedicalReport(record._id);
      downloadFile(response, `medical-report-${record._id}.pdf`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };
  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">YOUR HEALTH HISTORY</span><h1>Medical records</h1><p>Keep track of diagnoses, clinical notes and important health information.</p></div></div>
    <section className="panel"><div className="panel-heading"><div><h2>Record history</h2><p>Your available medical documents.</p></div><div className="panel-icon"><FileText/></div></div>
      {loading ? <div className="loading-line">Loading medical records…</div> : loadError ? (
        <div className="empty-state" role="alert">
          <h3>Unable to load medical records</h3>
          <p>{loadError}</p>
          <button className="btn btn-small btn-primary" type="button" onClick={() => {
            setLoading(true);
            loadRecords()
              .catch(error => toast.error(getErrorMessage(error)))
              .finally(() => setLoading(false));
          }}>Try again</button>
        </div>
      ) : records.length ? <div className="record-list">{records.map(r => <article className="record-item" key={r._id}><div className="record-icon"><FileText/></div><div className="record-info"><strong>{r.diagnosis || r.title || "Medical record"}</strong><span>{r.doctor?.name || r.doctor?.user?.name || "Healthcare provider"} · {r.notes || r.description || "Clinical record"}</span><small><CalendarDays size={13}/> {r.recordDate || r.createdAt ? new Date(r.recordDate || r.createdAt).toLocaleDateString() : "Date not available"}</small></div><div className="action-row">{r.reportUrl && <button className="btn btn-small btn-ghost" type="button" disabled={busyId === r._id} onClick={() => downloadReport(r)}><Download size={14}/> Download</button>}<label className="btn btn-small btn-ghost" htmlFor={`report-${r._id}`}><Upload size={14}/> {busyId === r._id ? "Uploading…" : "Upload report"}<input id={`report-${r._id}`} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden disabled={busyId === r._id} onChange={event => { uploadReport(r._id, event.target.files?.[0]); event.target.value = ""; }}/></label></div></article>)}</div> : <div><EmptyState title="No medical records yet" text="Your medical history will appear here when a doctor adds a record. You can upload reports after a record is created."/><div className="form-actions"><Link className="btn btn-primary" to="/appointments">View appointments</Link></div></div>}
    </section>
  </div>;
}
