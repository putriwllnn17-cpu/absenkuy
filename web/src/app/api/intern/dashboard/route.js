import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireActiveIntern, toIsoDate } from "@/lib/auth";
import { getWibParts, normalizeTimeHHMM } from "@/lib/wib";

function computeWindowState(hhmm, setting, todayAtt) {
  if (todayAtt && (todayAtt.status === "Izin" || todayAtt.status === "Sakit")) {
    return {
      can_check_in: false,
      check_in_message: `Anda berstatus ${todayAtt.status} hari ini.`,
      can_check_out: false,
      check_out_message: `Anda berstatus ${todayAtt.status} hari ini.`,
    };
  }

  const ciStart = normalizeTimeHHMM(setting.check_in_start);
  const ciEnd = normalizeTimeHHMM(setting.check_in_end);
  const coStart = normalizeTimeHHMM(setting.check_out_start);
  const coEnd = normalizeTimeHHMM(setting.check_out_end);

  let can_check_in = false;
  let check_in_message = "";
  if (todayAtt && todayAtt.check_in_time) {
    check_in_message = `Sudah absen masuk pukul ${todayAtt.check_in_time.slice(0, 5)} WIB`;
  } else if (hhmm < ciStart) {
    check_in_message = `Absensi masuk belum dibuka (mulai ${ciStart} WIB).`;
  } else if (hhmm > ciEnd) {
    check_in_message = `Batas waktu absensi masuk telah berakhir (${ciEnd} WIB).`;
  } else {
    can_check_in = true;
    check_in_message = `Absensi masuk dibuka sampai ${ciEnd} WIB.`;
  }

  let can_check_out = false;
  let check_out_message = "";
  if (todayAtt && todayAtt.check_out_time) {
    check_out_message = `Sudah absen pulang pukul ${todayAtt.check_out_time.slice(0, 5)} WIB`;
  } else if (!todayAtt || !todayAtt.check_in_time) {
    check_out_message =
      hhmm < coStart
        ? `Absensi pulang dibuka pukul ${coStart}–${coEnd} WIB.`
        : "Anda belum melakukan absensi masuk hari ini.";
  } else if (hhmm < coStart) {
    check_out_message = `Absensi pulang belum dibuka (mulai ${coStart} WIB).`;
  } else if (hhmm > coEnd) {
    check_out_message = `Batas waktu absensi pulang telah berakhir (${coEnd} WIB).`;
  } else {
    can_check_out = true;
    check_out_message = `Absensi pulang dibuka sampai ${coEnd} WIB.`;
  }

  return { can_check_in, check_in_message, can_check_out, check_out_message };
}

export async function GET(request) {
  const { user, error } = await requireActiveIntern(request);
  if (error) return error;

  const now = getWibParts();
  const settingRes = await query("SELECT * FROM attendance_settings LIMIT 1");
  const setting = settingRes.rows[0] || {
    check_in_start: "07:00",
    check_in_end: "08:00",
    check_out_start: "16:00",
    check_out_end: "16:30",
  };

  const attRes = await query(
    `SELECT * FROM attendance WHERE user_id = $1 ORDER BY date DESC`,
    [user.id]
  );

  const allAtts = attRes.rows.map((r) => ({
    ...r,
    date: toIsoDate(r.date),
  }));

  const todayAtt = allAtts.find((a) => a.date === now.dateStr) || null;
  const summary = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
  for (const a of allAtts) {
    if (summary[a.status] !== undefined) summary[a.status] += 1;
  }

  return NextResponse.json({
    profile: {
      full_name: user.full_name,
      nim_npm: user.nim_npm,
      university: user.university,
      faculty: user.faculty,
      major: user.major,
      phone: user.phone,
      email: user.email,
      start_date: toIsoDate(user.start_date),
      end_date: toIsoDate(user.end_date),
      photo_url: user.photo_url,
    },
    server_time: {
      iso: now.isoWib,
      date: now.dateStr,
      time: now.timeStr,
    },
    schedule: {
      check_in_start: normalizeTimeHHMM(setting.check_in_start),
      check_in_end: normalizeTimeHHMM(setting.check_in_end),
      check_out_start: normalizeTimeHHMM(setting.check_out_start),
      check_out_end: normalizeTimeHHMM(setting.check_out_end),
    },
    today_attendance: {
      status: todayAtt ? todayAtt.status : "Belum Absen",
      check_in_time: todayAtt?.check_in_time || null,
      check_out_time: todayAtt?.check_out_time || null,
      notes: todayAtt?.notes || null,
    },
    window_state: computeWindowState(now.hhmm, setting, todayAtt),
    summary,
    recent_history: allAtts.slice(0, 7).map((a) => ({
      id: a.id,
      date: a.date,
      check_in_time: a.check_in_time,
      check_out_time: a.check_out_time,
      status: a.status,
      notes: a.notes,
    })),
  });
}
