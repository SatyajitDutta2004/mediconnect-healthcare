import { useCallback, useEffect, useState } from "react";
import { Building2, Pencil, Plus, Stethoscope, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import EmptyState from "../../components/EmptyState";
import { getErrorMessage } from "../../services/api";
import { healthService } from "../../services/healthService";

const emptyHospital = {
  name: "", registrationNumber: "", email: "", phone: "", website: "",
  street: "", city: "", state: "", postalCode: "", description: "",
};

export default function AdminFacilities() {
  const [hospitals, setHospitals] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState("");
  const [hospitalForm, setHospitalForm] = useState(emptyHospital);
  const [editingHospital, setEditingHospital] = useState("");
  const [departmentForm, setDepartmentForm] = useState({ name: "", description: "" });
  const [editingDepartment, setEditingDepartment] = useState("");
  const [assignment, setAssignment] = useState({ doctorId: "", departmentId: "" });
  const [loading, setLoading] = useState(true);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    try {
      const [hospitalResult, doctorResult] = await Promise.all([
        healthService.hospitals({ page: 1, limit: 50 }),
        healthService.doctors({ page: 1, limit: 50 }),
      ]);
      const nextHospitals = hospitalResult?.hospitals || [];
      setHospitals(nextHospitals);
      setDoctors(doctorResult?.doctors || []);
      setSelectedHospital(current => nextHospitals.some(item => item._id === current) ? current : (nextHospitals[0]?._id || ""));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadFacilities(); }, [loadFacilities]);

  useEffect(() => {
    if (!selectedHospital) {
      setDepartments([]);
      return;
    }
    let active = true;
    healthService.hospitalDepartments(selectedHospital)
      .then(result => { if (active) setDepartments(result?.departments || []); })
      .catch(error => { if (active) toast.error(getErrorMessage(error)); });
    return () => { active = false; };
  }, [selectedHospital]);

  const updateHospitalField = event => {
    const { name, value } = event.target;
    setHospitalForm(current => ({ ...current, [name]: value }));
  };

  const saveHospital = async event => {
    event.preventDefault();
    const body = {
      name: hospitalForm.name,
      email: hospitalForm.email,
      phone: hospitalForm.phone,
      website: hospitalForm.website,
      address: {
        street: hospitalForm.street,
        city: hospitalForm.city,
        state: hospitalForm.state,
        postalCode: hospitalForm.postalCode,
      },
      description: hospitalForm.description,
    };
    try {
      if (editingHospital) await healthService.updateHospital(editingHospital, body);
      else await healthService.createHospital({ ...body, registrationNumber: hospitalForm.registrationNumber });
      toast.success(editingHospital ? "Hospital updated." : "Hospital added.");
      setHospitalForm(emptyHospital);
      setEditingHospital("");
      await loadFacilities();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const editHospital = hospital => {
    setEditingHospital(hospital._id);
    setHospitalForm({
      name: hospital.name || "", registrationNumber: "", email: hospital.email || "",
      phone: hospital.phone || "", website: hospital.website || "",
      street: hospital.address?.street || "", city: hospital.address?.city || "",
      state: hospital.address?.state || "", postalCode: hospital.address?.postalCode || "",
      description: hospital.description || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const deactivateHospital = async id => {
    if (!window.confirm("Deactivate this hospital and all of its departments?")) return;
    try {
      await healthService.deactivateHospital(id);
      toast.success("Hospital deactivated.");
      await loadFacilities();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const saveDepartment = async event => {
    event.preventDefault();
    if (!selectedHospital) return toast.error("Add or select a hospital first.");
    try {
      if (editingDepartment) {
        await healthService.updateDepartment(editingDepartment, departmentForm);
      } else {
        await healthService.createDepartment({ ...departmentForm, hospital: selectedHospital });
      }
      toast.success(editingDepartment ? "Department updated." : "Department added.");
      setDepartmentForm({ name: "", description: "" });
      setEditingDepartment("");
      const result = await healthService.hospitalDepartments(selectedHospital);
      setDepartments(result?.departments || []);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const deactivateDepartment = async id => {
    if (!window.confirm("Deactivate this department?")) return;
    try {
      await healthService.deactivateDepartment(id);
      setDepartments(current => current.filter(department => department._id !== id));
      toast.success("Department deactivated.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const assignDoctor = async event => {
    event.preventDefault();
    if (!assignment.doctorId || !selectedHospital) return toast.error("Choose a doctor and hospital.");
    try {
      await healthService.assignDoctorToHospital({
        doctorId: assignment.doctorId,
        hospitalId: selectedHospital,
        departmentId: assignment.departmentId || undefined,
      });
      toast.success("Doctor assigned to the selected hospital.");
      setAssignment({ doctorId: "", departmentId: "" });
      await loadFacilities();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">ADMINISTRATION</span><h1>Hospitals & departments</h1><p>Manage hospital details, clinical departments, and doctor assignments.</p></div></div>
      {loading ? <div className="loading-line">Loading facilities…</div> : <>
        <section className="panel">
          <div className="panel-heading"><div><h2>{editingHospital ? "Update hospital" : "Add hospital"}</h2><p>Hospital registration number is required when creating a new hospital.</p></div><Building2 size={20}/></div>
          <form className="form-grid" onSubmit={saveHospital}>
            <label>Hospital name<input name="name" value={hospitalForm.name} onChange={updateHospitalField} required/></label>
            <label>Registration number<input name="registrationNumber" value={hospitalForm.registrationNumber} onChange={updateHospitalField} required={!editingHospital} disabled={Boolean(editingHospital)}/></label>
            <label>Email<input type="email" name="email" value={hospitalForm.email} onChange={updateHospitalField} required/></label>
            <label>Phone<input name="phone" value={hospitalForm.phone} onChange={updateHospitalField} required/></label>
            <label>Website<input type="url" name="website" value={hospitalForm.website} onChange={updateHospitalField}/></label>
            <label>Street<input name="street" value={hospitalForm.street} onChange={updateHospitalField}/></label>
            <label>City<input name="city" value={hospitalForm.city} onChange={updateHospitalField} required/></label>
            <label>State<input name="state" value={hospitalForm.state} onChange={updateHospitalField} required/></label>
            <label>Postal code<input name="postalCode" value={hospitalForm.postalCode} onChange={updateHospitalField}/></label>
            <label className="full-width">Description<textarea name="description" rows="2" value={hospitalForm.description} onChange={updateHospitalField}/></label>
            <div className="form-actions"><button className="btn btn-primary" type="submit"><Plus size={16}/>{editingHospital ? "Save changes" : "Add hospital"}</button>{editingHospital && <button className="btn btn-ghost" type="button" onClick={() => { setEditingHospital(""); setHospitalForm(emptyHospital); }}>Cancel</button>}</div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><h2>Active hospitals</h2><p>Select one to manage its departments and assignments.</p></div></div>
          {hospitals.length ? <div className="table-wrap"><table><thead><tr><th>Hospital</th><th>Location</th><th>Contact</th><th>Actions</th></tr></thead><tbody>
            {hospitals.map(hospital => <tr key={hospital._id} className={selectedHospital === hospital._id ? "selected-row" : ""}>
              <td><button className="text-button" onClick={() => setSelectedHospital(hospital._id)}>{hospital.name}</button></td>
              <td>{hospital.address?.city}, {hospital.address?.state}</td>
              <td>{hospital.email}<small className="table-sub">{hospital.phone}</small></td>
              <td><button className="btn btn-small btn-ghost" onClick={() => editHospital(hospital)}><Pencil size={14}/> Edit</button> <button className="btn btn-small btn-ghost" onClick={() => deactivateHospital(hospital._id)}><Trash2 size={14}/> Deactivate</button></td>
            </tr>)}
          </tbody></table></div> : <EmptyState title="No active hospitals" text="Add a hospital above to manage its departments and doctors."/>}
        </section>

        {selectedHospital && <section className="panel">
          <div className="panel-heading"><div><h2>Departments</h2><p>{hospitals.find(hospital => hospital._id === selectedHospital)?.name}</p></div></div>
          <form className="form-grid" onSubmit={saveDepartment}>
            <label>Department name<input value={departmentForm.name} onChange={event => setDepartmentForm(current => ({ ...current, name: event.target.value }))} required/></label>
            <label>Description<input value={departmentForm.description} onChange={event => setDepartmentForm(current => ({ ...current, description: event.target.value }))}/></label>
            <div className="form-actions"><button className="btn btn-primary" type="submit"><Plus size={16}/>{editingDepartment ? "Save department" : "Add department"}</button>{editingDepartment && <button type="button" className="btn btn-ghost" onClick={() => { setEditingDepartment(""); setDepartmentForm({ name: "", description: "" }); }}>Cancel</button>}</div>
          </form>
          {departments.length ? <div className="table-wrap"><table><thead><tr><th>Department</th><th>Description</th><th>Actions</th></tr></thead><tbody>{departments.map(department => <tr key={department._id}><td>{department.name}</td><td>{department.description || "—"}</td><td><button className="btn btn-small btn-ghost" onClick={() => { setEditingDepartment(department._id); setDepartmentForm({ name: department.name, description: department.description || "" }); }}><Pencil size={14}/> Edit</button> <button className="btn btn-small btn-ghost" onClick={() => deactivateDepartment(department._id)}><Trash2 size={14}/> Deactivate</button></td></tr>)}</tbody></table></div> : <EmptyState title="No departments yet" text="Add the first department for this hospital."/>}
        </section>}

        <section className="panel">
          <div className="panel-heading"><div><h2>Assign a doctor</h2><p>Only approved doctors can be assigned.</p></div><Stethoscope size={20}/></div>
          <form className="form-grid" onSubmit={assignDoctor}>
            <label>Hospital<select value={selectedHospital} onChange={event => setSelectedHospital(event.target.value)} required><option value="">Select a hospital</option>{hospitals.map(hospital => <option key={hospital._id} value={hospital._id}>{hospital.name}</option>)}</select></label>
            <label>Doctor<select value={assignment.doctorId} onChange={event => setAssignment(current => ({ ...current, doctorId: event.target.value }))} required><option value="">Select an approved doctor</option>{doctors.map(doctor => <option key={doctor._id} value={doctor._id}>{doctor.user?.name || "Doctor"} — {doctor.specialization || "General"}</option>)}</select></label>
            <label>Department<select value={assignment.departmentId} onChange={event => setAssignment(current => ({ ...current, departmentId: event.target.value }))}><option value="">No department</option>{departments.map(department => <option key={department._id} value={department._id}>{department.name}</option>)}</select></label>
            <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={!hospitals.length || !doctors.length}><Stethoscope size={16}/>Assign doctor</button></div>
          </form>
        </section>
      </>}
    </div>
  );
}
