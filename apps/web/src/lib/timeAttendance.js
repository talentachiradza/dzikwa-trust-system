// Shared helpers for the Time & Attendance + Leave Management modules.

// Returns YYYY-MM-DD for a date (defaults to now) in local time.
export const dayKey = (d = new Date()) => {
  const dt = d instanceof Date ? d : new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// "08:00" -> 480 (minutes since midnight)
export const parseTimeToMinutes = (t) => {
  if (!t) return null;
  const [h, m] = String(t).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
};

// currentMinutes -> minutes since midnight for a Date
export const minutesSinceMidnight = (d = new Date()) => {
  const dt = d instanceof Date ? d : new Date(d);
  return dt.getHours() * 60 + dt.getMinutes();
};

// True if the clock-in time is after the configured standard start time.
export const isLateClockIn = (clockInIso, standardStart) => {
  const threshold = parseTimeToMinutes(standardStart);
  if (threshold == null) return false;
  return minutesSinceMidnight(new Date(clockInIso)) > threshold;
};

// Hours between two ISO timestamps, rounded to 2 decimals. 0 if missing.
export const computeHours = (clockIn, clockOut) => {
  if (!clockIn || !clockOut) return 0;
  const ms = new Date(clockOut).getTime() - new Date(clockIn).getTime();
  if (ms <= 0) return 0;
  return Math.round((ms / 3600000) * 100) / 100;
};

// Inclusive day count between two YYYY-MM-DD dates (1 if same day).
export const leaveDaysCount = (start, end) => {
  if (!start || !end) return 0;
  const s = new Date(start + "T00:00:00");
  const e = new Date(end + "T00:00:00");
  if (e < s) return 0;
  return Math.round((e - s) / 86400000) + 1;
};

export const isWeekend = (d) => {
  const dt = d instanceof Date ? d : new Date(d + "T00:00:00");
  const day = dt.getDay();
  return day === 0 || day === 6;
};

// Does an approved leave range cover a given YYYY-MM-DD day?
export const leaveCoversDay = (leave, dayKeyStr) => {
  if (!leave || leave.status !== "approved") return false;
  return dayKeyStr >= leave.start_date && dayKeyStr <= leave.end_date;
};

// Format an ISO timestamp as e.g. "08:14 AM".
export const formatTime = (iso) => {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

// Format hours with 2 decimals and an "h" suffix.
export const formatHours = (h) => {
  const n = Number(h || 0);
  return `${n.toFixed(2)} h`;
};
