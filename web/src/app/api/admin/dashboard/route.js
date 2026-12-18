import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin, toIsoDate } from "@/lib/auth";
import { addDaysIso, formatShortDate, getWibParts } from "@/lib/wib";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const now = getWibParts();
  const today = now.dateStr;

  const internsRes = await query(`
    SELECT u.id, u.account_status, p.start_date, p.end_date
    FROM users u
    JOIN intern_profiles p ON p.user_id = u.id
    WHERE u.role = 'intern'
  `);

  const interns = internsRes.rows;
  const approvedInterns = interns.filter((u) => u.account_status === "active");
  const activePeriodInterns = approvedInterns.filter((u) => {
    const s = toIsoDate(u.start_date);
    const e = toIsoDate(u.end_date);
    return s <= today && today <= e;
  });
  const pendingRegistrations = interns.filter(
    (u) => u.account_status === "pending"
  ).length;

  const todayAttRes = await query(
    `SELECT user_id, status FROM attendance WHERE date = $1`,
    [today]
  );
  const attMap = new Set(todayAttRes.rows.map((r) => r.user_id));

  const hadirToday = todayAttRes.rows.filter((a) => a.status === "Hadir").length;
  const izinToday = todayAttRes.rows.filter((a) => a.status === "Izin").length;
  const sakitToday = todayAttRes.rows.filter((a) => a.status === "Sakit").length;
  const belumAbsenToday = activePeriodInterns.filter(
    (u) => !attMap.has(u.id)
  ).length;

  const pendingLeavesRes = await query(
    `SELECT COUNT(*)::int AS cnt FROM leave_requests WHERE status = 'pending'`
  );
  const pendingLeaves = pendingLeavesRes.rows[0]?.cnt || 0;

  // Daily chart (last 14 days)
  const start14 = addDaysIso(today, -13);
  const atts14Res = await query(
    `SELECT date, status FROM attendance WHERE date >= $1 AND date <= $2`,
    [start14, today]
  );

  const dailyMap = {};
  for (let i = 0; i < 14; i++) {
    const iso = addDaysIso(start14, i);
    dailyMap[iso] = {
      date: formatShortDate(iso),
      iso_date: iso,
      Hadir: 0,
      Izin: 0,
      Sakit: 0,
      Alpha: 0,
    };
  }
  for (const r of atts14Res.rows) {
    const key = toIsoDate(r.date);
    if (dailyMap[key] && dailyMap[key][r.status] !== undefined) {
      dailyMap[key][r.status] += 1;
    }
  }

  // Monthly chart (last 6 months)
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const monthlyChart = [];
  for (let offset = 5; offset >= 0; offset--) {
    let m = now.month - offset;
    let y = now.year;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const mRes = await query(
      `SELECT status, COUNT(*)::int AS cnt
       FROM attendance
       WHERE EXTRACT(YEAR FROM date) = $1 AND EXTRACT(MONTH FROM date) = $2
       GROUP BY status`,
      [y, m]
    );
    const counts = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
    for (const row of mRes.rows) {
      if (counts[row.status] !== undefined) counts[row.status] = row.cnt;
    }
    monthlyChart.push({
      month: `${monthNames[m - 1]} ${y}`,
      ...counts,
    });
  }

  // Recent activity
  const recentRes = await query(`
    SELECT a.id, a.user_id, a.date, a.check_in_time, a.check_out_time, a.status, a.notes,
           p.full_name, p.university
    FROM attendance a
    JOIN users u ON u.id = a.user_id
    JOIN intern_profiles p ON p.user_id = u.id
    ORDER BY a.updated_at DESC
    LIMIT 10
  `);

  return NextResponse.json({
    cards: {
      total_interns: approvedInterns.length,
      active_period_interns: activePeriodInterns.length,
      hadir_today: hadirToday,
      izin_today: izinToday,
      sakit_today: sakitToday,
      belum_absen_today: belumAbsenToday,
      pending_registrations: pendingRegistrations,
      pending_leaves: pendingLeaves,
    },
    daily_chart: Object.values(dailyMap),
    monthly_chart: monthlyChart,
    recent_activity: recentRes.rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      full_name: r.full_name,
      university: r.university,
      date: toIsoDate(r.date),
      check_in_time: r.check_in_time,
      check_out_time: r.check_out_time,
      status: r.status,
      notes: r.notes,
    })),
    server_time: `${now.dateStr} ${now.timeStr} WIB`,
  });
}
