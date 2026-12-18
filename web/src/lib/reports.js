import { query } from "./db";
import { toIsoDate } from "./auth";
import { addDaysIso, getWibParts } from "./wib";

export function resolveReportRange({
  reportType = "monthly",
  targetDate,
  month,
  year,
  startDate,
  endDate,
}) {
  const now = getWibParts();
  const today = now.dateStr;

  if (reportType === "daily") {
    const d = targetDate || today;
    return { sDate: d, eDate: d };
  }
  if (reportType === "weekly") {
    const ref = targetDate || today;
    const [y, m, d] = ref.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const weekday = (dt.getUTCDay() + 6) % 7; // Monday = 0
    const sDate = addDaysIso(ref, -weekday);
    const eDate = addDaysIso(sDate, 6);
    return { sDate, eDate };
  }
  if (reportType === "monthly") {
    const y = Number(year || now.year);
    const m = Number(month || now.month);
    const sDate = `${y}-${String(m).padStart(2, "0")}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const eDate = `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
    return { sDate, eDate };
  }

  return {
    sDate: startDate || addDaysIso(today, -30),
    eDate: endDate || today,
  };
}

export async function fetchReportRows(sDate, eDate, userId) {
  const params = [sDate, eDate];
  let userFilter = "";
  if (userId) {
    params.push(Number(userId));
    userFilter = `AND a.user_id = $3`;
  }

  const res = await query(
    `SELECT a.date, a.check_in_time, a.check_out_time, a.status, a.notes,
            p.full_name, p.nim_npm, p.university
     FROM attendance a
     JOIN users u ON u.id = a.user_id
     JOIN intern_profiles p ON p.user_id = u.id
     WHERE a.date >= $1 AND a.date <= $2 ${userFilter}
     ORDER BY a.date DESC, p.full_name ASC`,
    params
  );

  return res.rows.map((r) => ({
    full_name: r.full_name,
    nim_npm: r.nim_npm,
    university: r.university,
    date: toIsoDate(r.date),
    check_in_time: r.check_in_time || "-",
    check_out_time: r.check_out_time || "-",
    status: r.status,
    notes: r.notes || "-",
  }));
}
