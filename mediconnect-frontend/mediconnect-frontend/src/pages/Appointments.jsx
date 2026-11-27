import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { healthService, createPaymentOrder, verifyPayment } from "../services/healthService";
import { getErrorMessage } from "../services/api";
import StatusBadge from "../components/StatusBadge";
import EmptyState from "../components/EmptyState";

const getLocalDate = (daysFromNow = 0) => {
  const now = new Date();
  now.setDate(now.getDate() + daysFromNow);
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
};

const getLocalMinutes = () => {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
};

function loadRazorpay() {
  return new Promise(resolve => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function Appointments() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [adminPage, setAdminPage] = useState(1);
  const [adminStatus, setAdminStatus] = useState("");
  const [adminPageInfo, setAdminPageInfo] = useState({ total: 0, pages: 1 });
  const [reviewedAppointments, setReviewedAppointments] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [reschedulingId, setReschedulingId] = useState("");
  const [doctors, setDoctors] = useState([]);
  const [adminPatients, setAdminPatients] = useState([]);
  const [adminPatientQuery, setAdminPatientQuery] = useState("");
  const [adminPatientSearch, setAdminPatientSearch] = useState("");
  const [adminPatientPage, setAdminPatientPage] = useState(1);
  const [adminPatientPageInfo, setAdminPatientPageInfo] = useState({ total: 0, pages: 1 });
  const [selectedAdminPatient, setSelectedAdminPatient] = useState(null);
  const [adminPatientsLoading, setAdminPatientsLoading] = useState(false);
  const [adminBookingForm, setAdminBookingForm] = useState({
    patientUserId: "",
    doctorId: "",
    date: "",
    availabilityId: "",
    reason: "",
    notes: "",
  });
  const [adminSlots, setAdminSlots] = useState([]);
  const [adminPastSlotsCount, setAdminPastSlotsCount] = useState(0);
  const [adminDateSlotCount, setAdminDateSlotCount] = useState(0);
  const [adminSlotsLoading, setAdminSlotsLoading] = useState(false);
  const [adminSlotsError, setAdminSlotsError] = useState("");
  const [adminBooking, setAdminBooking] = useState(false);
  const [selectedDoctorId, setSelectedDoctorId] = useState(
    searchParams.get("doctorId") || "",
  );
  const [date, setDate] = useState(() => getLocalDate(1));
  const [slots, setSlots] = useState([]);
  const [pastSlotsCount, setPastSlotsCount] = useState(0);
  const [dateSlotCount, setDateSlotCount] = useState(0);
  const [slotsError, setSlotsError] = useState("");
  const [selectedAvailabilityId, setSelectedAvailabilityId] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [doctorsLoading, setDoctorsLoading] = useState(false);
  const [doctorsError, setDoctorsError] = useState("");
  const [doctorsReloadKey, setDoctorsReloadKey] = useState(0);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const [availabilityForm, setAvailabilityForm] = useState({
    doctorId: "",
    date: "",
    startTime: "",
    endTime: "",
    slotDuration: "30",
  });
  const [creatingAvailability, setCreatingAvailability] = useState(false);
  const scheduleDuration = Number(availabilityForm.slotDuration);
  const scheduleStart = availabilityForm.startTime
    ? Number(availabilityForm.startTime.slice(0, 2)) * 60 + Number(availabilityForm.startTime.slice(3, 5))
    : null;
  const scheduleEnd = availabilityForm.endTime
    ? Number(availabilityForm.endTime.slice(0, 2)) * 60 + Number(availabilityForm.endTime.slice(3, 5))
    : null;
  const schedulePotentialSlotCount = scheduleStart !== null && scheduleEnd !== null && scheduleEnd > scheduleStart
    ? Math.floor((scheduleEnd - scheduleStart) / scheduleDuration)
    : 0;
  const scheduleSlotCount = availabilityForm.date === getLocalDate()
    ? Array.from({ length: schedulePotentialSlotCount }, (_, index) =>
        scheduleStart + index * scheduleDuration,
      ).filter(slotStart => slotStart > getLocalMinutes()).length
    : schedulePotentialSlotCount;
  const scheduleOnlyHasPastSlots = schedulePotentialSlotCount > 0 && scheduleSlotCount === 0;
  const scheduleHasInvalidRange = scheduleStart !== null && scheduleEnd !== null && scheduleEnd <= scheduleStart;

  const refresh = async () => {
    setLoadError("");
    try {
      const result = user?.role === "doctor"
        ? await healthService.doctorAppointments()
        : user?.role === "admin"
          ? await healthService.adminAppointments({ page: adminPage, limit: 20, ...(adminStatus ? { status: adminStatus } : {}) })
          : await healthService.myAppointments();
      const data = result?.appointments || result?.data?.appointments || result || [];
      setRows(Array.isArray(data) ? data : []);
      if (user?.role === "admin") {
        setAdminPageInfo({
          total: result?.totalAppointments || 0,
          pages: Math.max(result?.totalPages || 1, 1),
        });
      }
    } catch (error) {
      setLoadError(getErrorMessage(error));
      throw error;
    }
  };

  const adminCancel = async appointment => {
    if (!window.confirm("Cancel this appointment and release its time slot?")) return;
    setBusyId(appointment._id);
    try {
      await healthService.cancelAdminAppointment(appointment._id);
      toast.success("Appointment cancelled.");
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  useEffect(() => {
    if (!["patient", "admin"].includes(user?.role)) return;

    let active = true;
    setDoctorsLoading(true);
    setDoctorsError("");

    healthService.doctors({ limit: 50 })
      .then(result => {
        if (!active) return;
        const data = result?.doctors || result?.data?.doctors || result || [];
        setDoctors(Array.isArray(data) ? data : []);
      })
      .catch(error => {
        if (active) {
          setDoctorsError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setDoctorsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.role, doctorsReloadKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setAdminPatientSearch(adminPatientQuery.trim());
      setAdminPatientPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [adminPatientQuery]);

  useEffect(() => {
    if (user?.role !== "admin") return undefined;
    let active = true;
    setAdminPatientsLoading(true);
    healthService.adminUsers({
      role: "patient",
      isActive: true,
      page: adminPatientPage,
      limit: 20,
      ...(adminPatientSearch ? { search: adminPatientSearch } : {}),
    })
      .then(result => {
        if (!active) return;
        const users = result?.users || [];
        setAdminPatients(users);
        setAdminPatientPageInfo({
          total: result?.total || 0,
          pages: Math.max(result?.totalPages || 1, 1),
        });
      })
      .catch(error => {
        if (active) toast.error(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setAdminPatientsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.role, adminPatientPage, adminPatientSearch]);

  useEffect(() => {
    if (user?.role !== "admin" || !adminBookingForm.doctorId || !adminBookingForm.date) {
      setAdminSlots([]);
      setAdminSlotsError("");
      setAdminSlotsLoading(false);
      setAdminPastSlotsCount(0);
      setAdminDateSlotCount(0);
      setAdminBookingForm(current => ({ ...current, availabilityId: "" }));
      return undefined;
    }

    let active = true;
    setAdminSlots([]);
    setAdminSlotsError("");
    setAdminPastSlotsCount(0);
    setAdminDateSlotCount(0);
    setAdminBookingForm(current => ({ ...current, availabilityId: "" }));
    setAdminSlotsLoading(true);
    healthService.doctorAvailability(adminBookingForm.doctorId, adminBookingForm.date)
      .then(result => {
        if (active) {
          setAdminSlots(result?.slots || []);
          setAdminPastSlotsCount(result?.pastAvailableSlots || 0);
          setAdminDateSlotCount(result?.totalSlots || 0);
        }
      })
      .catch(error => {
        if (active) setAdminSlotsError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setAdminSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.role, adminBookingForm.doctorId, adminBookingForm.date]);

  useEffect(() => {
    if (user?.role !== "patient") return;
    let active = true;
    healthService.myReviews()
      .then(result => {
        if (!active) return;
        const reviews = result?.reviews || [];
        setReviewedAppointments(new Set(reviews.map(review => String(review.appointment?._id || review.appointment))));
      })
      .catch(error => toast.error(getErrorMessage(error)));
    return () => { active = false; };
  }, [user?.role]);

  useEffect(() => {
    let active = true;
    setSlots([]);
    setSlotsError("");
    setPastSlotsCount(0);
    setDateSlotCount(0);
    setSelectedAvailabilityId("");
    setSlotsLoading(false);

    if (!selectedDoctorId || !date) return undefined;

    setSlotsLoading(true);
    healthService.doctorAvailability(selectedDoctorId, date)
      .then(result => {
        if (!active) return;
        const data = result?.slots || result?.data?.slots || [];
        setSlots(Array.isArray(data) ? data : []);
        setPastSlotsCount(result?.pastAvailableSlots || 0);
        setDateSlotCount(result?.totalSlots || 0);
      })
      .catch(error => {
        if (active) {
          setSlotsError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setSlotsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDoctorId, date]);

  useEffect(() => {
    refresh().catch(error => toast.error(getErrorMessage(error))).finally(() => setLoading(false));
  }, [user?.role, adminPage, adminStatus]);

  const bookAppointment = async (event) => {
    event.preventDefault();
    setBooking(true);

    try {
      if (reschedulingId) {
        await healthService.rescheduleAppointment(reschedulingId, selectedAvailabilityId);
        toast.success("Appointment rescheduled. The doctor must confirm the new time.");
      } else {
        await healthService.createAppointment({
          availabilityId: selectedAvailabilityId,
          reason: reason.trim(),
          notes: notes.trim(),
        });
        toast.success("Appointment booked successfully");
      }
      setSlots(currentSlots =>
        currentSlots.filter(slot => slot._id !== selectedAvailabilityId),
      );
      setSelectedAvailabilityId("");
      setReason("");
      setNotes("");
      setReschedulingId("");
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBooking(false);
    }
  };

  const beginReschedule = appointment => {
    setReschedulingId(appointment._id);
    setSelectedDoctorId(appointment.doctor?._id || appointment.doctor || "");
    setSelectedAvailabilityId("");
    setDate(appointment.appointmentDate
      ? new Date(appointment.appointmentDate).toISOString().slice(0, 10)
      : "");
    setReason(appointment.reason || "");
    setNotes(appointment.notes || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const cancelReschedule = () => {
    setReschedulingId("");
    setDate(getLocalDate(1));
    setSelectedAvailabilityId("");
    setReason("");
    setNotes("");
  };

  const reviewAppointment = async appointment => {
    const ratingInput = window.prompt("Rate this visit from 1 to 5:");
    if (ratingInput === null) return;
    const rating = Number(ratingInput);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      toast.error("Enter a whole-number rating from 1 to 5.");
      return;
    }
    const comment = window.prompt("Share optional feedback:") ?? undefined;
    if (comment === undefined) return;
    if (comment.trim().length > 1000) {
      toast.error("Review comments must be 1000 characters or fewer.");
      return;
    }
    setBusyId(appointment._id);
    try {
      await healthService.createReview({
        appointmentId: appointment._id,
        rating,
        comment,
      });
      setReviewedAppointments(current => new Set([...current, String(appointment._id)]));
      toast.success("Thank you for your feedback.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId("");
    }
  };

  const prepareAvailabilityForBooking = () => {
    setAvailabilityForm(current => ({
      ...current,
      doctorId: adminBookingForm.doctorId,
      date: adminBookingForm.date,
    }));
    document.getElementById("doctor-availability-form")?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  };

  const createDoctorAvailability = async (event) => {
    event.preventDefault();
    setCreatingAvailability(true);

    try {
      const { doctorId, ...schedule } = availabilityForm;
      const result = await healthService.createAvailability({
        ...schedule,
        ...(user?.role === "admin" ? { doctorId } : {}),
        slotDuration: Number(schedule.slotDuration),
      });
      const totalSlots = result?.totalSlots ?? result?.slots?.length ?? 0;
      const skippedSlots = result?.skippedOverlappingSlots || 0;
      toast.success(result?.alreadyExists
        ? result.message
        : skippedSlots
          ? `${totalSlots} slot(s) created; ${skippedSlots} overlapping slot(s) skipped.`
          : `${totalSlots} appointment slot(s) created`);
      setAvailabilityForm(current => ({ ...current, date: "" }));
      if (user?.role === "admin") {
        setAdminSlots(result?.slots || []);
        setAdminSlotsError("");
        setAdminPastSlotsCount(0);
        setAdminDateSlotCount(result?.totalSlots || 0);
        setAdminBookingForm(current => ({
          ...current,
          doctorId: availabilityForm.doctorId,
          date: availabilityForm.date,
        }));
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCreatingAvailability(false);
    }
  };

  const createAdminAppointment = async event => {
    event.preventDefault();
    setAdminBooking(true);
    try {
      await healthService.createAdminAppointment({
        patientUserId: adminBookingForm.patientUserId,
        availabilityId: adminBookingForm.availabilityId,
        reason: adminBookingForm.reason.trim(),
        notes: adminBookingForm.notes.trim(),
      });
      toast.success("Appointment created. The patient and doctor can now see it.");
      setAdminSlots(current => current.filter(slot => slot._id !== adminBookingForm.availabilityId));
      setAdminBookingForm(current => ({
        ...current,
        availabilityId: "",
        reason: "",
        notes: "",
      }));
      await refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setAdminBooking(false);
    }
  };

  const updateStatus = async (id, status) => {
    setBusyId(id);
    try {
      await healthService.updateAppointmentStatus(id, status);
      toast.success(`Appointment ${status}`);
      await refresh();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusyId(""); }
  };

  const pay = async (appointment) => {
    setBusyId(appointment._id);
    try {
      const loaded = await loadRazorpay();
      if (!loaded) throw new Error("Unable to load Razorpay Checkout.");
      const order = await createPaymentOrder(appointment._id);
      const razorpayOrder = order.razorpayOrder || order;
      const options = {
        key: order.keyId || order.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || "INR",
        name: "MediConnect",
        description: "Appointment payment",
        order_id: razorpayOrder.id || razorpayOrder.orderId,
        handler: async (response) => {
          try {
            await verifyPayment({
              appointmentId: appointment._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });
            toast.success("Payment verified successfully");
            await refresh();
          } catch (error) { toast.error(getErrorMessage(error)); }
        },
        prefill: { name: user?.name, email: user?.email, contact: user?.phone },
        theme: { color: "#0f766e" }
      };
      if (!options.key || !options.order_id || !options.amount) throw new Error("Payment order response is missing key, order ID, or amount. Check your backend create-order response.");
      new window.Razorpay(options).open();
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusyId(""); }
  };

  return (
    <div className="page-stack">
      <div className="page-heading"><div><span className="eyebrow">CARE SCHEDULE</span><h1>Appointments</h1><p>Manage upcoming visits and review your appointment history.</p></div></div>
      {["doctor", "admin"].includes(user?.role) && <section className="panel" id="doctor-availability-form">
        <div className="panel-heading"><div><h2>{user?.role === "admin" ? "Set doctor availability" : "Set your availability"}</h2><p>Create bookable appointment slots for patients.</p></div><div className="panel-icon"><Plus/></div></div>
        <form onSubmit={createDoctorAvailability}>
          <div className="form-grid">
            {user?.role === "admin" && <label>Doctor<select value={availabilityForm.doctorId} onChange={event => setAvailabilityForm(current => ({ ...current, doctorId: event.target.value }))} required disabled={doctorsLoading}><option value="">{doctorsLoading ? "Loading doctors…" : "Select an approved doctor"}</option>{doctors.map(doctor => <option key={doctor._id} value={doctor._id}>{doctor.user?.name || doctor.name || "Doctor"} — {doctor.specialization || "General physician"}</option>)}</select></label>}
            <label>Date<input type="date" min={getLocalDate()} value={availabilityForm.date} onChange={event => setAvailabilityForm(current => ({ ...current, date: event.target.value }))} required/></label>
            <label>Start time<input type="time" value={availabilityForm.startTime} onChange={event => setAvailabilityForm(current => ({ ...current, startTime: event.target.value }))} required/></label>
            <label>End time<input type="time" value={availabilityForm.endTime} onChange={event => setAvailabilityForm(current => ({ ...current, endTime: event.target.value }))} required/></label>
            <label>Slot duration<select value={availabilityForm.slotDuration} onChange={event => setAvailabilityForm(current => ({ ...current, slotDuration: event.target.value }))}>
              {[5, 10, 15, 20, 30, 45, 60, 90, 120].map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
            </select></label>
          </div>
          {scheduleHasInvalidRange && <p className="tiny-note" role="alert">End time must be later than start time.</p>}
          {scheduleStart !== null && scheduleEnd !== null && !scheduleHasInvalidRange && (
            <p className="tiny-note" role="status">
              {scheduleSlotCount
                ? `Up to ${scheduleSlotCount} ${scheduleSlotCount === 1 ? "slot" : "slots"} will be added. Times overlapping existing availability are skipped.`
                : scheduleOnlyHasPastSlots
                  ? "All slot start times on this date have passed. Choose a future date or a later start time."
                  : `This schedule is shorter than ${scheduleDuration} minutes. Choose a shorter slot duration or extend the working hours.`}
            </p>
          )}
          <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={creatingAvailability || scheduleHasInvalidRange || (scheduleStart !== null && scheduleEnd !== null && scheduleSlotCount === 0)}>{creatingAvailability ? "Creating slots…" : "Create availability"}</button></div>
        </form>
      </section>}
      {user?.role === "admin" && <section className="panel">
        <div className="panel-heading"><div><h2>Book an appointment for a patient</h2><p>Select an active patient and an available doctor slot. The appointment will appear in both accounts.</p></div><div className="panel-icon"><CalendarDays/></div></div>
        <form onSubmit={createAdminAppointment}>
          <div className="form-grid">
            <label>Search patients<input type="search" value={adminPatientQuery} onChange={event => setAdminPatientQuery(event.target.value)} placeholder="Search by name, email or phone"/></label>
            <label>Patient
              <select value={adminBookingForm.patientUserId} onChange={event => {
                const patient = adminPatients.find(item => item._id === event.target.value);
                setSelectedAdminPatient(patient || null);
                setAdminBookingForm(current => ({ ...current, patientUserId: event.target.value }));
              }} required disabled={adminPatientsLoading}>
                <option value="">{adminPatientsLoading ? "Loading patients…" : adminPatients.length ? "Select an active patient" : "No active patients found"}</option>
                {selectedAdminPatient && !adminPatients.some(item => item._id === selectedAdminPatient._id) && <option value={selectedAdminPatient._id}>{selectedAdminPatient.name} · {selectedAdminPatient.email}</option>}
                {adminPatients.map(patient => <option key={patient._id} value={patient._id}>{patient.name} · {patient.email}</option>)}
              </select>
              {adminPatientPageInfo.pages > 1 && <span className="tiny-note">Patient page {adminPatientPage} of {adminPatientPageInfo.pages} · {adminPatientPageInfo.total} active patients</span>}
            </label>
            <label>Doctor<select value={adminBookingForm.doctorId} onChange={event => setAdminBookingForm(current => ({ ...current, doctorId: event.target.value }))} required disabled={doctorsLoading}><option value="">{doctorsLoading ? "Loading doctors…" : "Select an approved doctor"}</option>{doctors.map(doctor => <option key={doctor._id} value={doctor._id}>{doctor.user?.name || doctor.name || "Doctor"} — {doctor.specialization || "General physician"}</option>)}</select></label>
            <label>Date<input type="date" min={getLocalDate()} value={adminBookingForm.date} onChange={event => setAdminBookingForm(current => ({ ...current, date: event.target.value }))} required/></label>
            <label>Available time<select value={adminBookingForm.availabilityId} onChange={event => setAdminBookingForm(current => ({ ...current, availabilityId: event.target.value }))} required disabled={!adminBookingForm.doctorId || !adminBookingForm.date || adminSlotsLoading || !adminSlots.length}><option value="">{adminSlotsLoading ? "Checking availability…" : "Select a time slot"}</option>{adminSlots.map(slot => <option key={slot._id} value={slot._id}>{slot.startTime} – {slot.endTime}</option>)}</select></label>
            <label>Reason for visit<input value={adminBookingForm.reason} onChange={event => setAdminBookingForm(current => ({ ...current, reason: event.target.value }))} maxLength={500} required placeholder="Briefly describe the reason"/></label>
            <label className="full-field">Notes (optional)<input value={adminBookingForm.notes} onChange={event => setAdminBookingForm(current => ({ ...current, notes: event.target.value }))} maxLength={1000} placeholder="Additional information for the doctor"/></label>
          </div>
          {doctorsError && <p className="tiny-note" role="alert">Could not load approved doctors: {doctorsError} <button className="btn btn-small btn-ghost" type="button" onClick={() => setDoctorsReloadKey(value => value + 1)}>Try again</button></p>}
          {!doctorsLoading && !doctorsError && !doctors.length && <p className="tiny-note" role="status">No approved doctors are available yet. An administrator must approve a doctor before appointments can be scheduled.</p>}
          {adminPatientPageInfo.pages > 1 && <div className="consultation-pagination">
            <button className="btn btn-small btn-ghost" type="button" disabled={adminPatientPage <= 1 || adminPatientsLoading} onClick={() => setAdminPatientPage(current => current - 1)}><ChevronLeft size={15}/> Previous patients</button>
            <button className="btn btn-small btn-ghost" type="button" disabled={adminPatientPage >= adminPatientPageInfo.pages || adminPatientsLoading} onClick={() => setAdminPatientPage(current => current + 1)}>More patients <ChevronRight size={15}/></button>
          </div>}
          {adminSlotsError && <p className="tiny-note" role="alert">Could not load doctor availability: {adminSlotsError}</p>}
          {adminBookingForm.doctorId && adminBookingForm.date && !adminSlotsLoading && !adminSlotsError && !adminSlots.length && (
            <div className="availability-empty-note" role="status">
              <p>{adminPastSlotsCount
                ? "This doctor's available times for the selected date have already passed."
                : adminDateSlotCount
                    ? "This doctor's schedule has no free appointment slots for this date."
                    : "No availability has been created for this doctor on this date."} Choose a future date or add future availability.</p>
              <button className="btn btn-small btn-ghost" type="button" onClick={prepareAvailabilityForBooking}>Set availability for this doctor and date</button>
            </div>
          )}
          <div className="form-actions"><button className="btn btn-primary" type="submit" disabled={adminBooking || !adminBookingForm.patientUserId || !adminBookingForm.availabilityId}>{adminBooking ? "Booking…" : "Create appointment"}</button></div>
        </form>
      </section>}
      {user?.role === "patient" && <section className="panel">
        <div className="panel-heading"><div><h2>{reschedulingId ? "Reschedule appointment" : "Book an appointment"}</h2><p>{reschedulingId ? "Choose a new available time. Your doctor must confirm the new schedule." : "Choose an approved doctor, date and available time slot."}</p></div><div className="panel-icon"><Plus/></div></div>
        <form onSubmit={bookAppointment}>
          <div className="form-grid">
            <label>
              Doctor
              <select
                value={selectedDoctorId}
                onChange={event => setSelectedDoctorId(event.target.value)}
                required
                disabled={doctorsLoading}
              >
                <option value="">{doctorsLoading ? "Loading doctors…" : "Select a doctor"}</option>
                {doctors.map(doctor => (
                  <option key={doctor._id} value={doctor._id}>
                    {doctor.user?.name || doctor.name || "Doctor"} — {doctor.specialization || "General physician"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input
                type="date"
                value={date}
                min={getLocalDate()}
                onChange={event => setDate(event.target.value)}
                required
              />
            </label>
            <label>
              Available time
              <select
                value={selectedAvailabilityId}
                onChange={event => setSelectedAvailabilityId(event.target.value)}
                required
                disabled={!date || !selectedDoctorId || slotsLoading || !slots.length}
              >
                <option value="">
                  {slotsLoading
                    ? "Checking availability…"
                    : !selectedDoctorId
                      ? "Select a doctor first"
                      : !date
                        ? "Select a date first"
                        : slots.length
                          ? "Select a time slot"
                          : "No available times"}
                </option>
                {slots.map(slot => (
                  <option key={slot._id} value={slot._id}>
                    {slot.startTime} – {slot.endTime}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reason for visit
              <input
                value={reason}
                onChange={event => setReason(event.target.value)}
                maxLength={500}
                placeholder="Briefly describe your reason for booking"
                required
              />
            </label>
            <label className="full-field">
              Notes (optional)
              <input
                value={notes}
                onChange={event => setNotes(event.target.value)}
                maxLength={1000}
                placeholder="Additional information for the doctor"
              />
            </label>
          </div>
          {doctorsError && <p className="tiny-note" role="alert">Could not load approved doctors: {doctorsError} <button className="btn btn-small btn-ghost" type="button" onClick={() => setDoctorsReloadKey(value => value + 1)}>Try again</button></p>}
          {!doctorsLoading && !doctorsError && !doctors.length && <p className="tiny-note" role="status">No approved doctors are available yet. Please check back after a doctor has been approved.</p>}
          {selectedDoctorId && date && slotsError && (
            <p className="tiny-note" role="alert">Could not load available times: {slotsError}</p>
          )}
          {selectedDoctorId && date && !slotsLoading && !slotsError && slots.length === 0 && (
            <p className="tiny-note" role="status">
              {pastSlotsCount
                ? "This doctor's available times for the selected date have already passed. Choose a future date."
                : dateSlotCount
                    ? "No free slots remain for this doctor on the selected date. Try another date."
                    : "No availability has been created for this doctor on the selected date. Try another date or ask the doctor/clinic to publish appointment times."}
            </p>
          )}
          {!selectedDoctorId || !date ? (
            <p className="tiny-note" role="status">
              Select an approved doctor and a date to check real appointment times. If none are available, the doctor or an admin must create a schedule first.
            </p>
          ) : null}
          <div className="form-actions">
            {reschedulingId && <button className="btn btn-ghost" type="button" onClick={cancelReschedule}>Cancel reschedule</button>}
            <button className="btn btn-primary" type="submit" disabled={booking || !selectedAvailabilityId}>
              {booking ? "Saving…" : reschedulingId ? "Reschedule appointment" : "Book appointment"}
            </button>
          </div>
        </form>
      </section>}
      <section className="panel">
        <div className="panel-heading"><div><h2>All appointments</h2><p>{user?.role === "admin" ? `${adminPageInfo.total} appointment(s) found` : `${rows.length} appointment(s) found`}</p></div><div className="action-row">{user?.role === "admin" && <label className="consultation-filter">Status<select value={adminStatus} onChange={event => { setAdminStatus(event.target.value); setAdminPage(1); }}><option value="">All statuses</option>{["pending", "confirmed", "completed", "cancelled"].map(status => <option key={status} value={status}>{status}</option>)}</select></label>}<button className="btn btn-small btn-ghost" type="button" disabled={loading} onClick={() => refresh().catch(error => toast.error(getErrorMessage(error)))}>Refresh</button><div className="panel-icon"><CalendarDays/></div></div></div>
        {loading ? <div className="loading-line">Loading appointments…</div> : loadError ? <div className="empty-state"><h3>Unable to load appointments</h3><p>{loadError}</p><button className="btn btn-small btn-primary" type="button" onClick={() => { setLoading(true); refresh().catch(error => toast.error(getErrorMessage(error))).finally(() => setLoading(false)); }}>Try again</button></div> : rows.length ? <div className="table-wrap"><table><thead><tr><th>Reference</th><th>{user?.role === "doctor" ? "Patient" : user?.role === "admin" ? "Patient / Doctor" : "Doctor"}</th><th>Date & time</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          {rows.map(a => <tr key={a._id}><td><strong>{a.reason || "Consultation"}</strong><small className="table-sub">{a._id}</small></td><td>{user?.role === "doctor" ? a.patient?.user?.name || a.patient?.name || "Patient" : user?.role === "admin" ? `${a.patient?.user?.name || "Patient"} / ${a.doctor?.user?.name || "Doctor"}` : a.doctor?.user?.name || a.doctor?.name || "Doctor"}</td><td>{a.appointmentDate ? new Date(a.appointmentDate).toLocaleDateString(undefined, { timeZone: "UTC" }) : a.date ? new Date(a.date).toLocaleDateString() : "—"}<small className="table-sub">{a.startTime && a.endTime ? `${a.startTime} – ${a.endTime}` : ""}</small></td><td><StatusBadge status={a.status}/></td><td><div className="action-row">
            {user?.role === "doctor" && a.status === "pending" && <><button className="btn btn-small btn-primary" disabled={busyId === a._id} onClick={() => updateStatus(a._id, "confirmed")}>Confirm</button><button className="btn btn-small btn-ghost" disabled={busyId === a._id} onClick={() => updateStatus(a._id, "cancelled")}>Decline</button></>}
            {user?.role === "patient" && a.status === "confirmed" && <button className="btn btn-small btn-primary" disabled={busyId === a._id || import.meta.env.VITE_ENABLE_PAYMENTS !== "true"} title={import.meta.env.VITE_ENABLE_PAYMENTS === "true" ? "Online payment is optional" : "Online payments are not configured; your appointment remains active"} onClick={() => pay(a)}>{import.meta.env.VITE_ENABLE_PAYMENTS === "true" ? "Pay (optional)" : "Payment unavailable"}</button>}
            {user?.role === "patient" && a.status === "completed" && (reviewedAppointments.has(String(a._id)) ? <span className="tiny-note">Reviewed</span> : <button className="btn btn-small btn-ghost" disabled={busyId === a._id} onClick={() => reviewAppointment(a)}>Review doctor</button>)}
            {user?.role === "patient" && ["pending", "confirmed"].includes(a.status) && <button className="btn btn-small btn-ghost" disabled={busyId === a._id} onClick={() => beginReschedule(a)}>Reschedule</button>}
            {user?.role === "patient" && a.status === "pending" && <button className="btn btn-small btn-ghost" disabled={busyId === a._id} onClick={async () => { try { await healthService.cancelAppointment(a._id); await refresh(); toast.success("Appointment cancelled"); } catch(e) { toast.error(getErrorMessage(e)); } }}>Cancel</button>}
            {user?.role === "admin" && ["pending", "confirmed"].includes(a.status) && <button className="btn btn-small btn-ghost" disabled={busyId === a._id} onClick={() => adminCancel(a)}>Cancel appointment</button>}
          </div></td></tr>)}
        </tbody></table></div> : <EmptyState title="No appointments yet" text={user?.role === "patient" ? "No booking is saved yet. Choose a doctor, date and available time above, then book to see it here." : "Appointments will appear here when patients book a visit."}/>}
      </section>
      {user?.role === "admin" && adminPageInfo.pages > 1 && <div className="consultation-pagination">
        <button className="btn btn-small btn-ghost" disabled={adminPage <= 1} onClick={() => setAdminPage(current => current - 1)}><ChevronLeft size={15}/> Previous</button>
        <span>Page {adminPage} of {adminPageInfo.pages}</span>
        <button className="btn btn-small btn-ghost" disabled={adminPage >= adminPageInfo.pages} onClick={() => setAdminPage(current => current + 1)}>Next <ChevronRight size={15}/></button>
      </div>}
    </div>
  );
}
