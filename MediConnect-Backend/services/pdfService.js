import PDFDocument from "pdfkit";

export const generatePrescriptionPdf = (prescription) =>
  new Promise((resolve, reject) => {
    const document = new PDFDocument({ margin: 48 });
    const chunks = [];

    document.on("data", (chunk) => chunks.push(chunk));
    document.on("error", reject);
    document.on("end", () => resolve(Buffer.concat(chunks)));

    const patientName = prescription.patient?.user?.name || "Patient";
    const doctorName = prescription.doctor?.user?.name || "Doctor";
    const appointment = prescription.appointment;

    document
      .fontSize(20)
      .fillColor("#0f766e")
      .text("MediConnect", { align: "center" });
    document
      .fontSize(11)
      .fillColor("#475569")
      .text("Prescription", { align: "center" });
    document.moveDown();

    document.fillColor("#111827").fontSize(11);
    document.text(`Patient: ${patientName}`);
    document.text(`Doctor: ${doctorName}`);
    document.text(
      `Prescription date: ${new Date(prescription.prescriptionDate).toLocaleDateString("en-IN")}`,
    );
    if (appointment?.appointmentDate) {
      document.text(
        `Appointment: ${new Date(appointment.appointmentDate).toLocaleDateString("en-IN")} ${appointment.startTime || ""}${appointment.endTime ? ` – ${appointment.endTime}` : ""}`,
      );
    }

    document.moveDown();
    document.fontSize(13).text("Diagnosis", { underline: true });
    document.moveDown(0.4);
    document.fontSize(11).text(prescription.diagnosis);

    document.moveDown();
    document.fontSize(13).text("Medicines", { underline: true });
    document.moveDown(0.4);
    prescription.medicines.forEach((medicine, index) => {
      document.fontSize(11).text(`${index + 1}. ${medicine.medicineName}`);
      document.text(`Dosage: ${medicine.dosage}`);
      document.text(`Frequency: ${medicine.frequency}`);
      document.text(`Duration: ${medicine.duration}`);
      if (medicine.instructions) document.text(`Instructions: ${medicine.instructions}`);
      document.moveDown(0.5);
    });

    if (prescription.advice) {
      document.fontSize(13).text("Advice", { underline: true });
      document.moveDown(0.4);
      document.fontSize(11).text(prescription.advice);
    }

    if (prescription.followUpDate) {
      document.moveDown();
      document.text(
        `Follow-up date: ${new Date(prescription.followUpDate).toLocaleDateString("en-IN")}`,
      );
    }

    document.end();
  });