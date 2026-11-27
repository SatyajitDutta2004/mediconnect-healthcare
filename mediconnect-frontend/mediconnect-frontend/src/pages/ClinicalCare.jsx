import { useEffect, useMemo, useState } from "react";
import { ClipboardPlus, Pill, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import EmptyState from "../components/EmptyState";
import { getErrorMessage } from "../services/api";
import { healthService } from "../services/healthService";

const emptyMedicine = () => ({
  medicineName: "",
  dosage: "",
  frequency: "",
  duration: "",
  instructions: "",
});

const getRows = (result, key) =>
  result?.[key] || result?.data?.[key] || [];

export default function ClinicalCare() {
  const [appointments, setAppointments] = useState([]);
  const [appointmentId, setAppointmentId] = useState("");
  const [history, setHistory] = useState({ records: [], prescriptions: [] });
  const [appointmentsError, setAppointmentsError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState("");
  const [appointmentsReloadKey, setAppointmentsReloadKey] = useState(0);
  const [historyReloadKey, setHistoryReloadKey] = useState(0);
  const [record, setRecord] = useState({
    title: "",
    recordType: "consultation",
    symptoms: "",
    diagnosis: "",
    treatment: "",
    notes: "",
  });
  const [prescription, setPrescription] = useState({
    diagnosis: "",
    advice: "",
    followUpDate: "",
    medicines: [emptyMedicine()],
  });

  useEffect(() => {
    let active = true;
    setAppointmentsError("");
    setLoading(true);
    healthService.doctorAppointments()
      .then(result => {
        if (!active) return;
        const rows = getRows(result, "appointments");
        setAppointments(rows.filter(item => ["confirmed", "completed"].includes(item.status)));
      })
      .catch(error => {
        if (active) setAppointmentsError(getErrorMessage(error));
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [appointmentsReloadKey]);

  const selectedAppointment = useMemo(
    () => appointments.find(item => item._id === appointmentId),
    [appointments, appointmentId],
  );
  const patientId = selectedAppointment?.patient?._id || selectedAppointment?.patient;

  useEffect(() => {
    let active = true;
    setHistory({ records: [], prescriptions: [] });
    setHistoryError("");
    if (!patientId) {
      setHistoryLoading(false);
      return undefined;
    }
    setHistoryLoading(true);
    Promise.all([
      healthService.patientMedicalRecords(patientId),
      healthService.patientPrescriptions(patientId),
    ])
      .then(([recordResult, prescriptionResult]) => {
        if (!active) return;
        setHistory({
          records: getRows(recordResult, "medicalRecords"),
          prescriptions: getRows(prescriptionResult, "prescriptions"),
        });
      })
      .catch(error => {
        if (active) setHistoryError(getErrorMessage(error));
      })
      .finally(() => active && setHistoryLoading(false));
    return () => { active = false; };
  }, [patientId, historyReloadKey]);

  const submitRecord = async event => {
    event.preventDefault();
    setSaving("record");
    try {
      await healthService.createMedicalRecord({ ...record, appointmentId });
      toast.success("Medical record saved.");
      setRecord({ title: "", recordType: "consultation", symptoms: "", diagnosis: "", treatment: "", notes: "" });
      const result = await healthService.patientMedicalRecords(patientId);
      setHistory(current => ({ ...current, records: getRows(result, "medicalRecords") }));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving("");
    }
  };

  const submitPrescription = async event => {
    event.preventDefault();
    setSaving("prescription");
    try {
      await healthService.createPrescription({
        ...prescription,
        appointmentId,
        followUpDate: prescription.followUpDate || null,
        medicines: prescription.medicines.filter(item => item.medicineName.trim()),
      });
      toast.success("Prescription saved.");
      setPrescription({ diagnosis: "", advice: "", followUpDate: "", medicines: [emptyMedicine()] });
      const result = await healthService.patientPrescriptions(patientId);
      setHistory(current => ({ ...current, prescriptions: getRows(result, "prescriptions") }));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving("");
    }
  };

  const updateMedicine = (index, field, value) => {
    setPrescription(current => ({
      ...current,
      medicines: current.medicines.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    }));
  };

  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">DOCTOR WORKSPACE</span><h1>Clinical care</h1><p>Review patient history and add appointment-linked records and prescriptions.</p></div></div>
      <section className="panel">
        <div className="panel-heading"><div><h2>Select a patient visit</h2><p>Clinical actions are available only for your confirmed or completed appointments.</p></div></div>
        {loading ? <div className="loading-line">Loading appointments…</div> : appointments.length ? (
          <div className="form-grid"><label>Appointment
            <select value={appointmentId} onChange={event => setAppointmentId(event.target.value)}>
              <option value="">Select a visit</option>
              {appointments.map(item => (
                <option key={item._id} value={item._id}>
                  {(item.patient?.user?.name || item.patient?.name || "Patient")} · {new Date(item.appointmentDate).toLocaleDateString()} {item.startTime} · {item.status}
                </option>
              ))}
            </select>
          </label></div>
        ) : appointmentsError ? (
          <div className="empty-state" role="alert">
            <h3>Unable to load clinical visits</h3>
            <p>{appointmentsError}</p>
            <button className="btn btn-small btn-primary" type="button" onClick={() => setAppointmentsReloadKey(value => value + 1)}>Try again</button>
          </div>
        ) : <EmptyState title="No clinical visits available" text="Confirmed and completed appointments will appear here." />}
      </section>

      {selectedAppointment && <>
        <section className="panel">
          <div className="panel-heading"><div><h2>Patient history</h2><p>{selectedAppointment.patient?.user?.name || "Selected patient"}</p></div></div>
          <div className="record-list">
            <h3>Medical records</h3>
            {historyLoading ? <p className="tiny-note">Loading patient history…</p> : historyError ? <p className="tiny-note" role="alert">Could not load patient history: {historyError} <button className="btn btn-small btn-ghost" type="button" onClick={() => setHistoryReloadKey(value => value + 1)}>Try again</button></p> : history.records.length ? history.records.map(item => <article className="record-item" key={item._id}><div className="record-info"><strong>{item.title}</strong><span>{item.diagnosis || item.notes || "No notes"}</span><small>{new Date(item.recordDate || item.createdAt).toLocaleDateString()}</small></div></article>) : <p className="tiny-note">No prior records for this doctor.</p>}
            <h3>Prescriptions</h3>
            {!historyLoading && !historyError && (history.prescriptions.length ? history.prescriptions.map(item => <article className="record-item" key={item._id}><div className="record-info"><strong>{item.diagnosis}</strong><span>{item.medicines.map(medicine => medicine.medicineName).join(", ")}</span></div></article>) : <p className="tiny-note">No prior prescriptions for this doctor.</p>)}
          </div>
        </section>

        <div className="doctor-grid">
          <form className="panel" onSubmit={submitRecord}>
            <div className="panel-heading"><div><h2>Create medical record</h2><p>Record the clinical outcome of this visit.</p></div><div className="panel-icon"><ClipboardPlus size={18}/></div></div>
            <div className="form-grid">
              <label>Title<input required maxLength={150} value={record.title} onChange={event => setRecord(current => ({ ...current, title: event.target.value }))}/></label>
              <label>Record type<select value={record.recordType} onChange={event => setRecord(current => ({ ...current, recordType: event.target.value }))}>{["consultation", "diagnosis", "lab-report", "prescription", "scan-report", "other"].map(value => <option key={value} value={value}>{value.replace("-", " ")}</option>)}</select></label>
              <label className="full-field">Symptoms<textarea maxLength={2000} value={record.symptoms} onChange={event => setRecord(current => ({ ...current, symptoms: event.target.value }))}/></label>
              <label className="full-field">Diagnosis<textarea maxLength={2000} value={record.diagnosis} onChange={event => setRecord(current => ({ ...current, diagnosis: event.target.value }))}/></label>
              <label className="full-field">Treatment<textarea maxLength={2000} value={record.treatment} onChange={event => setRecord(current => ({ ...current, treatment: event.target.value }))}/></label>
              <label className="full-field">Notes<textarea maxLength={2000} value={record.notes} onChange={event => setRecord(current => ({ ...current, notes: event.target.value }))}/></label>
            </div>
            <div className="form-actions"><button className="btn btn-primary" disabled={saving === "record"}>{saving === "record" ? "Saving…" : "Save record"}</button></div>
          </form>

          <form className="panel" onSubmit={submitPrescription}>
            <div className="panel-heading"><div><h2>Create prescription</h2><p>At least one complete medicine entry is required.</p></div><div className="panel-icon"><Pill size={18}/></div></div>
            <div className="form-grid">
              <label className="full-field">Diagnosis<input required maxLength={2000} value={prescription.diagnosis} onChange={event => setPrescription(current => ({ ...current, diagnosis: event.target.value }))}/></label>
              {prescription.medicines.map((medicine, index) => <div className="medicine-entry full-field" key={index}>
                <div className="panel-heading"><strong>Medicine {index + 1}</strong>{prescription.medicines.length > 1 && <button className="btn btn-small btn-ghost" type="button" onClick={() => setPrescription(current => ({ ...current, medicines: current.medicines.filter((_, itemIndex) => itemIndex !== index) }))}><Trash2 size={14}/></button>}</div>
                <div className="form-grid">
                  {[
                    ["medicineName", "Medicine name", 150],
                    ["dosage", "Dosage", 100],
                    ["frequency", "Frequency", 100],
                    ["duration", "Duration", 100],
                    ["instructions", "Instructions", 500],
                  ].map(([field, label, maxLength]) => <label key={field}>{label}<input maxLength={maxLength} required={field !== "instructions"} value={medicine[field]} onChange={event => updateMedicine(index, field, event.target.value)}/></label>)}
                </div>
              </div>)}
              <button className="btn btn-small btn-ghost full-field" type="button" disabled={prescription.medicines.length >= 50} onClick={() => setPrescription(current => ({ ...current, medicines: [...current.medicines, emptyMedicine()] }))}><Plus size={14}/> {prescription.medicines.length >= 50 ? "Maximum medicines reached" : "Add medicine"}</button>
              <label className="full-field">Advice<textarea maxLength={2000} value={prescription.advice} onChange={event => setPrescription(current => ({ ...current, advice: event.target.value }))}/></label>
              <label>Follow-up date<input type="date" min={new Date().toISOString().slice(0, 10)} value={prescription.followUpDate} onChange={event => setPrescription(current => ({ ...current, followUpDate: event.target.value }))}/></label>
            </div>
            <div className="form-actions"><button className="btn btn-primary" disabled={saving === "prescription"}>{saving === "prescription" ? "Saving…" : "Save prescription"}</button></div>
          </form>
        </div>
      </>}
    </div>
  );
}
