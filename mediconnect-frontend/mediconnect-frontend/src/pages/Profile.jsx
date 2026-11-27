import { useEffect, useState } from "react";
import { UserRound, Save } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { healthService } from "../services/healthService";
import { getErrorMessage } from "../services/api";
import { authService } from "../services/authService";

export default function Profile() {
  const { user, setUser } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || "",
    phone: user?.phone || "",
    profileImage: user?.profileImage || "",
    dateOfBirth: "",
    gender: "prefer_not_to_say",
    bloodGroup: "",
    emergencyContact: { name: "", relationship: "", phone: "" },
    allergies: [],
    medicalConditions: [],
    address: {
      street: "",
      city: "",
      state: "",
      country: "India",
      postalCode: "",
    },
  });
  const [busy, setBusy] = useState(false);
  const [profileLoading, setProfileLoading] = useState(user?.role !== "admin");
  const [profileLoadError, setProfileLoadError] = useState("");
  const [profileReloadKey, setProfileReloadKey] = useState(0);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (user?.role === "admin") {
        setProfileLoading(false);
        return;
      }
      setProfileLoading(true);
      setProfileLoadError("");
      try {
        const data = user?.role === "doctor" ? await healthService.doctorProfile() : await healthService.patientProfile();
        const profile = data?.profile || data?.patient || data?.doctor || data;
        if (active) {
          setForm(current => ({
            ...current,
            name: profile?.user?.name || user?.name || "",
            phone: profile?.user?.phone || user?.phone || "",
            profileImage: profile?.profileImage || profile?.user?.profileImage || user?.profileImage || "",
            specialization: profile?.specialization || "",
            qualification: profile?.qualification || "",
            experience: profile?.experience ?? "",
            consultationFee: profile?.consultationFee ?? "",
            biography: profile?.biography || "",
            languages: profile?.languages || [],
            dateOfBirth: profile?.dateOfBirth
              ? new Date(profile.dateOfBirth).toISOString().slice(0, 10)
              : "",
            gender: profile?.gender || "prefer_not_to_say",
            bloodGroup: profile?.bloodGroup || "",
            emergencyContact: { ...current.emergencyContact, ...(profile?.emergencyContact || {}) },
            allergies: profile?.allergies || [],
            medicalConditions: profile?.medicalConditions || [],
            address: {
              ...current.address,
              ...(typeof profile?.address === "object" ? profile.address : {}),
            },
          }));
        }
      } catch (error) {
        if (active) setProfileLoadError(getErrorMessage(error));
      } finally {
        if (active) setProfileLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, [user, profileReloadKey]);
  const change = e => {
    const { name, value } = e.target;
    if (name.startsWith("address.")) {
      const field = name.slice("address.".length);
      setForm(current => ({
        ...current,
        address: { ...current.address, [field]: value },
      }));
      return;
    }
    setForm(current => ({ ...current, [name]: value }));
  };
  const save = async e => {
    e.preventDefault(); setBusy(true);
    try {
      const userResult = await healthService.updateUserProfile({
        name: form.name,
        phone: form.phone,
        profileImage: form.profileImage,
      });
      const updatedUser = userResult?.user;
      if (updatedUser) {
        setUser(updatedUser);
        localStorage.setItem("mediconnect_user", JSON.stringify(updatedUser));
      }
      if (user?.role === "doctor") {
        await healthService.updateDoctorProfile({
          specialization: form.specialization,
          qualification: Array.isArray(form.qualification)
            ? form.qualification
            : form.qualification.split(",").map(value => value.trim()).filter(Boolean),
          experience: Number(form.experience || 0),
          consultationFee: Number(form.consultationFee || 0),
          biography: form.biography,
          languages: form.languages,
          profileImage: form.profileImage,
        });
      } else {
        if (user?.role === "patient") {
          await healthService.updatePatientProfile({
            dateOfBirth: form.dateOfBirth || null,
            gender: form.gender,
            bloodGroup: form.bloodGroup,
            address: form.address,
            emergencyContact: form.emergencyContact,
            allergies: Array.isArray(form.allergies)
              ? form.allergies
              : form.allergies.split(",").map(value => value.trim()).filter(Boolean),
            medicalConditions: Array.isArray(form.medicalConditions)
              ? form.medicalConditions
              : form.medicalConditions.split(",").map(value => value.trim()).filter(Boolean),
            profileImage: form.profileImage,
          });
        }
      }
      toast.success("Profile updated");
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusy(false); }
  };
  const changePassword = async event => {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    try {
      const response = await authService.changePassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      if (response.data?.token) {
        localStorage.setItem("mediconnect_token", response.data.token);
      }
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      toast.success(response.data?.message || "Password changed successfully.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setPasswordBusy(false);
    }
  };
  return <div className="page-stack">
    <div className="page-heading"><div><span className="eyebrow">ACCOUNT SETTINGS</span><h1>My profile</h1><p>Keep your personal information accurate and up to date.</p></div></div>
    <form className="panel profile-panel" onSubmit={save}>
      <div className="profile-heading"><div className="profile-avatar"><UserRound size={28}/>{form.profileImage && <img key={form.profileImage} src={form.profileImage} alt="" onError={event => { event.currentTarget.hidden = true; }}/>}</div><div><h2>{user?.name || "Your profile"}</h2><p>{user?.email} · {user?.role}</p></div></div>
      {profileLoading && <div className="loading-line">Loading profile…</div>}
      {profileLoadError && <p className="tiny-note" role="alert">Could not load your profile: {profileLoadError} <button className="btn btn-small btn-ghost" type="button" onClick={() => setProfileReloadKey(value => value + 1)}>Try again</button></p>}
      <div className="form-grid">
        <label>Full name<input name="name" minLength="2" maxLength="80" required value={form.name} onChange={change}/></label>
        <label>Phone number<input name="phone" type="tel" minLength="7" maxLength="20" pattern="[0-9+() -]{7,20}" title="Use 7 to 20 digits, spaces, +, parentheses, or hyphens." value={form.phone} onChange={change}/></label>
        <label>Email address<input value={user?.email || ""} disabled/></label>
        <label className="full-field">Profile image URL<input name="profileImage" type="url" maxLength="2048" placeholder="https://example.com/photo.jpg" value={form.profileImage} onChange={change}/></label>
        {user?.role === "patient" ? <>
          <label>Date of birth<input name="dateOfBirth" type="date" value={form.dateOfBirth} onChange={change}/></label>
          <label>Gender<select name="gender" value={form.gender} onChange={change}>
            <option value="prefer_not_to_say">Prefer not to say</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select></label>
          <label>Blood group<select name="bloodGroup" value={form.bloodGroup} onChange={change}>
            <option value="">Not specified</option>
            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(group => (
              <option key={group} value={group}>{group}</option>
            ))}
          </select></label>
          <label>Street address<input name="address.street" value={form.address.street} onChange={change}/></label>
          <label>City<input name="address.city" value={form.address.city} onChange={change}/></label>
          <label>State<input name="address.state" value={form.address.state} onChange={change}/></label>
          <label>Country<input name="address.country" value={form.address.country} onChange={change}/></label>
          <label>Postal code<input name="address.postalCode" value={form.address.postalCode} onChange={change}/></label>
          <label>Emergency contact name<input name="emergencyContact.name" value={form.emergencyContact.name} onChange={event => setForm(current => ({ ...current, emergencyContact: { ...current.emergencyContact, name: event.target.value } }))}/></label>
          <label>Relationship<input name="emergencyContact.relationship" value={form.emergencyContact.relationship} onChange={event => setForm(current => ({ ...current, emergencyContact: { ...current.emergencyContact, relationship: event.target.value } }))}/></label>
          <label>Emergency contact phone<input name="emergencyContact.phone" type="tel" value={form.emergencyContact.phone} onChange={event => setForm(current => ({ ...current, emergencyContact: { ...current.emergencyContact, phone: event.target.value } }))}/></label>
          <label>Allergies (comma-separated)<input value={Array.isArray(form.allergies) ? form.allergies.join(", ") : form.allergies} onChange={event => setForm(current => ({ ...current, allergies: event.target.value }))}/></label>
          <label>Medical conditions (comma-separated)<input value={Array.isArray(form.medicalConditions) ? form.medicalConditions.join(", ") : form.medicalConditions} onChange={event => setForm(current => ({ ...current, medicalConditions: event.target.value }))}/></label>
        </> : user?.role === "doctor" ? <>
          <label>Specialization<input name="specialization" value={form.specialization || ""} onChange={change}/></label>
          <label>Qualification<input name="qualification" value={form.qualification || ""} onChange={change}/></label>
          <label>Years of experience<input name="experience" type="number" min="0" value={form.experience || ""} onChange={change}/></label>
          <label>Consultation fee<input name="consultationFee" type="number" min="0" value={form.consultationFee || ""} onChange={change}/></label>
          <label className="full-field">Biography<input name="biography" value={form.biography || ""} onChange={change}/></label>
          <label className="full-field">Languages (comma-separated)<input name="languages" value={Array.isArray(form.languages) ? form.languages.join(", ") : form.languages || ""} onChange={event => setForm(current => ({ ...current, languages: event.target.value.split(",").map(language => language.trim()).filter(Boolean) }))}/></label>
        </> : null}
      </div>
      <div className="form-actions"><button className="btn btn-primary" disabled={busy || profileLoading || Boolean(profileLoadError)}><Save size={17}/>{busy ? "Saving…" : "Save changes"}</button></div>
    </form>
    <form className="panel profile-panel" onSubmit={changePassword}>
      <div className="panel-heading"><div><h2>Change password</h2><p>Choose a new password you have not used before.</p></div></div>
      <div className="form-grid">
        <label>Current password<input type="password" autoComplete="current-password" minLength="8" required value={passwords.currentPassword} onChange={event => setPasswords(current => ({ ...current, currentPassword: event.target.value }))}/></label>
        <label>New password<input type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={passwords.newPassword} onChange={event => setPasswords(current => ({ ...current, newPassword: event.target.value }))}/></label>
        <label>Confirm new password<input type="password" autoComplete="new-password" minLength="8" maxLength="72" required value={passwords.confirmPassword} onChange={event => setPasswords(current => ({ ...current, confirmPassword: event.target.value }))}/></label>
      </div>
      <div className="form-actions"><button className="btn btn-primary" disabled={passwordBusy}>{passwordBusy ? "Updating…" : "Change password"}</button></div>
    </form>
  </div>;
}
