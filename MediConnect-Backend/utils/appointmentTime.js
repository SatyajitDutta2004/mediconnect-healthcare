export const getLocalDateTime = () => {
  const timeZone = process.env.APP_TIME_ZONE || "Asia/Kolkata";
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const values = {};

  parts.forEach((part) => {
    values[part.type] = part.value;
  });

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${values.hour}:${values.minute}`,
  };
};

export const isFutureSlot = (date, startTime) => {
  const localNow = getLocalDateTime();
  const slotDate = new Date(date).toISOString().slice(0, 10);

  if (slotDate > localNow.date) return true;
  if (slotDate < localNow.date) return false;
  return startTime > localNow.time;
};

export const getUtcDateTime = (
  date,
  time,
  timeZone = process.env.APP_TIME_ZONE || "Asia/Kolkata",
) => {
  const dateMatch = typeof date === "string" && /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timeMatch = typeof time === "string" && /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);

  if (!dateMatch || !timeMatch) {
    throw new Error("A valid YYYY-MM-DD date and HH:mm time are required");
  }

  const targetParts = {
    year: Number(dateMatch[1]),
    month: Number(dateMatch[2]),
    day: Number(dateMatch[3]),
    hour: Number(timeMatch[1]),
    minute: Number(timeMatch[2]),
    second: 0,
  };
  const targetAsUtc = Date.UTC(
    targetParts.year,
    targetParts.month - 1,
    targetParts.day,
    targetParts.hour,
    targetParts.minute,
    targetParts.second,
  );
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  let timestamp = targetAsUtc;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = Object.fromEntries(
      formatter.formatToParts(new Date(timestamp))
        .filter(part => part.type !== "literal")
        .map(part => [part.type, Number(part.value)]),
    );
    const displayedAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    const adjustment = targetAsUtc - displayedAsUtc;
    timestamp += adjustment;
    if (adjustment === 0) break;
  }

  const result = new Date(timestamp);
  const verifiedParts = Object.fromEntries(
    formatter.formatToParts(result)
      .filter(part => part.type !== "literal")
      .map(part => [part.type, Number(part.value)]),
  );
  if (
    verifiedParts.year !== targetParts.year ||
    verifiedParts.month !== targetParts.month ||
    verifiedParts.day !== targetParts.day ||
    verifiedParts.hour !== targetParts.hour ||
    verifiedParts.minute !== targetParts.minute
  ) {
    throw new Error("The selected time is not valid in the configured time zone");
  }

  return result;
};
