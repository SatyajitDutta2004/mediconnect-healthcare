const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

const minutesToTime = (minutes) => {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${String(hours).padStart(2, "0")}:${String(remainingMinutes).padStart(2, "0")}`;
};

const generateSlots = ({
  doctor,
  date,
  startTime,
  endTime,
  duration,
  breaks,
}) => {
  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  const breakRanges = breaks.map(({ startTime: breakStart, endTime: breakEnd }) => ({
    start: timeToMinutes(breakStart),
    end: timeToMinutes(breakEnd),
  }));
  const slots = [];

  for (
    let current = startMinutes;
    current + duration <= endMinutes;
    current += duration
  ) {
    const slotEnd = current + duration;
    const overlapsBreak = breakRanges.some(
      (item) => current < item.end && slotEnd > item.start,
    );

    if (!overlapsBreak) {
      slots.push({
        doctor: doctor._id,
        hospital: doctor.hospital || null,
        department: doctor.department || null,
        date,
        startTime: minutesToTime(current),
        endTime: minutesToTime(slotEnd),
        duration,
        status: "available",
      });
    }
  }

  return slots;
};

export default generateSlots;