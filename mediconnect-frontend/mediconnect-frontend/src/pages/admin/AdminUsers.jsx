import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import EmptyState from "../../components/EmptyState";
import StatusBadge from "../../components/StatusBadge";
import { getErrorMessage } from "../../services/api";
import { healthService } from "../../services/healthService";

export default function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [page, setPage] = useState(1);
  const [role, setRole] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [pageInfo, setPageInfo] = useState({ total: 0, totalPages: 1 });
  const [creating, setCreating] = useState(false);
  const [createBusy, setCreateBusy] = useState(false);
  const [newUser, setNewUser] = useState({
    name: "", email: "", phone: "", password: "", role: "patient",
    specialization: "", qualification: "", experience: "", consultationFee: "", licenseNumber: "",
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await healthService.adminUsers({
        page,
        limit: 20,
        ...(role ? { role } : {}),
        ...(activeFilter ? { isActive: activeFilter } : {}),
      });
      setUsers(result?.users || []);
      setPageInfo({ total: result?.total || 0, totalPages: Math.max(result?.totalPages || 1, 1) });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [page, role, activeFilter]);

  useEffect(() => { load(); }, [load]);

  const toggleActive = async user => {
    setBusyId(user._id);
    try {
      await healthService.updateUserStatus(user._id, !user.isActive);
      toast.success(`Account ${user.isActive ? "deactivated" : "activated"}.`);
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  const createUser = async event => {
    event.preventDefault();
    setCreateBusy(true);
    try {
      const payload = { ...newUser };
      if (payload.role === "doctor") {
        payload.qualification = newUser.qualification.split(",").map(value => value.trim()).filter(Boolean);
        payload.experience = Number(newUser.experience);
        payload.consultationFee = Number(newUser.consultationFee);
      } else {
        delete payload.specialization;
        delete payload.qualification;
        delete payload.experience;
        delete payload.consultationFee;
        delete payload.licenseNumber;
      }
      await healthService.createManagedUser(payload);
      toast.success(`${newUser.role === "doctor" ? "Doctor" : "Patient"} account created.`);
      setNewUser({
        name: "", email: "", phone: "", password: "", role: "patient",
        specialization: "", qualification: "", experience: "", consultationFee: "", licenseNumber: "",
      });
      setCreating(false);
      setPage(1);
      await load();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCreateBusy(false);
    }
  };

  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">ADMINISTRATION</span><h1>User management</h1><p>Review patient and doctor accounts and control access.</p></div></div>
      <section className="panel">
        <div className="panel-heading"><div><h2>Add a patient or doctor</h2><p>Admin-created doctor accounts are approved immediately. Set a temporary password and share it securely.</p></div><button className="btn btn-small btn-primary" type="button" onClick={() => setCreating(current => !current)}>{creating ? "Close form" : "Add account"}</button></div>
        {creating && <form className="form-grid" onSubmit={createUser}>
          <label>Account type<select value={newUser.role} onChange={event => setNewUser(current => ({ ...current, role: event.target.value }))}><option value="patient">Patient</option><option value="doctor">Doctor (approved)</option></select></label>
          <label>Full name<input value={newUser.name} onChange={event => setNewUser(current => ({ ...current, name: event.target.value }))} minLength="2" maxLength="80" required/></label>
          <label>Email<input type="email" autoComplete="email" value={newUser.email} onChange={event => setNewUser(current => ({ ...current, email: event.target.value }))} required/></label>
          <label>Phone<input type="tel" value={newUser.phone} onChange={event => setNewUser(current => ({ ...current, phone: event.target.value }))}/></label>
          <label>Temporary password<input type="password" autoComplete="new-password" value={newUser.password} onChange={event => setNewUser(current => ({ ...current, password: event.target.value }))} minLength="12" maxLength="72" required/></label>
          {newUser.role === "doctor" && <>
            <label>Specialization<input value={newUser.specialization} onChange={event => setNewUser(current => ({ ...current, specialization: event.target.value }))} required/></label>
            <label>Qualifications (comma-separated)<input value={newUser.qualification} onChange={event => setNewUser(current => ({ ...current, qualification: event.target.value }))} required/></label>
            <label>Years of experience<input type="number" min="0" step="any" value={newUser.experience} onChange={event => setNewUser(current => ({ ...current, experience: event.target.value }))} required/></label>
            <label>Consultation fee<input type="number" min="0" step="any" value={newUser.consultationFee} onChange={event => setNewUser(current => ({ ...current, consultationFee: event.target.value }))} required/></label>
            <label>Medical license number<input value={newUser.licenseNumber} onChange={event => setNewUser(current => ({ ...current, licenseNumber: event.target.value }))} required/></label>
          </>}
          <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={createBusy}>{createBusy ? "Creating…" : "Create account"}</button></div>
        </form>}
      </section>
      <section className="panel">
        <div className="panel-heading">
          <div><h2>Accounts</h2><p>{pageInfo.total} account(s)</p></div>
          <div className="consultation-tools">
            <label className="consultation-filter">Role<select value={role} onChange={event => { setRole(event.target.value); setPage(1); }}><option value="">All roles</option><option value="patient">Patients</option><option value="doctor">Doctors</option><option value="admin">Admins</option></select></label>
            <label className="consultation-filter">State<select value={activeFilter} onChange={event => { setActiveFilter(event.target.value); setPage(1); }}><option value="">All states</option><option value="true">Active</option><option value="false">Inactive</option></select></label>
          </div>
        </div>
        {loading ? <div className="loading-line">Loading accounts…</div> : users.length ? (
          <div className="table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Email verified</th><th>State</th><th>Action</th></tr></thead><tbody>
            {users.map(user => <tr key={user._id}>
              <td><div className="admin-user-cell"><div className="admin-user-avatar">{(user.name || "U").slice(0, 1).toUpperCase()}{user.profileImage && <img key={user.profileImage} src={user.profileImage} alt="" onError={event => { event.currentTarget.hidden = true; }}/>}</div><div><strong>{user.name}</strong><small className="table-sub">{user.email} · {user.phone || "No phone"}</small></div></div></td>
              <td>{Array.isArray(user.roles) && user.roles.length ? user.roles.join(" / ") : user.role}</td>
              <td><StatusBadge status={user.isEmailVerified ? "verified" : "unverified"}/></td>
              <td><StatusBadge status={user.isActive ? "active" : "inactive"}/></td>
              <td>{user.roles?.includes("admin") || user.role === "admin" ? <span className="tiny-note">Protected</span> : <button className={`btn btn-small ${user.isActive ? "btn-ghost" : "btn-primary"}`} disabled={busyId === user._id} onClick={() => toggleActive(user)}><UserRound size={14}/>{user.isActive ? "Deactivate" : "Activate"}</button>}</td>
            </tr>)}
          </tbody></table></div>
        ) : <EmptyState title="No user accounts found" text="Try changing the filters."/>}
        {pageInfo.totalPages > 1 && <div className="consultation-pagination">
          <button className="btn btn-small btn-ghost" disabled={page <= 1} onClick={() => setPage(current => current - 1)}><ChevronLeft size={15}/> Previous</button>
          <span>Page {page} of {pageInfo.totalPages}</span>
          <button className="btn btn-small btn-ghost" disabled={page >= pageInfo.totalPages} onClick={() => setPage(current => current + 1)}>Next <ChevronRight size={15}/></button>
        </div>}
      </section>
    </div>
  );
}
