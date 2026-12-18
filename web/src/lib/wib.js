/**
 * Server-side WIB (Asia/Jakarta) date & time helpers.
 * Never relies on client device clock.
 */
export function getWibParts(dateInput = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = {};
  for (const p of fmt.formatToParts(dateInput)) {
    if (p.type !== "literal") parts[p.type] = p.value;
  }
  const hour = parts.hour === "24" ? "00" : parts.hour;
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  const timeStr = `${hour}:${parts.minute}:${parts.second}`;
  const hhmm = `${hour}:${parts.minute}`;
  return {
    dateStr,
    timeStr,
    hhmm,
    isoWib: `${dateStr}T${timeStr}+07:00`,
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
  };
}

export function normalizeTimeHHMM(t) {
  if (!t) return "00:00";
  return String(t).slice(0, 5);
}

export function addDaysIso(isoDate, deltaDays) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

export function formatShortDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${String(d).padStart(2, "0")} ${months[m - 1]}`;
}
