import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireActiveIntern } from "@/lib/auth";
import { getWibParts, normalizeTimeHHMM } from "@/lib/wib";

export async function POST(request) {
  const { user, error } = await requireActiveIntern(request);
  if (error) return error;

  const now = getWibParts();
  const settingRes = await query("SELECT * FROM attendance_settings LIMIT 1");
  const setting = settingRes.rows[0];
  const ciStart = normalizeTimeHHMM(setting.check_in_start);
  const ciEnd = normalizeTimeHHMM(setting.check_in_end);

  const existingRes = await query(
    "SELECT * FROM attendance WHERE user_id = $1 AND date = $2",
    [user.id, now.dateStr]
  );
  if (existingRes.rowCount > 0) {
    const existing = existingRes.rows[0];
    if (existing.status === "Izin" || existing.status === "Sakit") {
      return NextResponse.json(
        { detail: `Anda tercatat ${existing.status} pada hari ini.` },
        { status: 400 }
      );
    }
    if (existing.check_in_time) {
      return NextResponse.json(
        { detail: "Anda sudah melakukan absensi masuk hari ini." },
        { status: 400 }
      );
    }
  }

  if (now.hhmm < ciStart) {
    return NextResponse.json(
      { detail: `Absensi masuk belum dibuka. Jadwal mulai pukul ${ciStart} WIB.` },
      { status: 400 }
    );
  }
  if (now.hhmm > ciEnd) {
    return NextResponse.json(
      { detail: `Batas waktu absensi masuk (${ciEnd} WIB) telah berakhir.` },
      { status: 400 }
    );
  }

  await query(
    `INSERT INTO attendance (user_id, date, check_in_time, status)
     VALUES ($1, $2, $3, 'Hadir')`,
    [user.id, now.dateStr, now.timeStr]
  );

  await logActivity({
    actorId: user.id,
    actorName: user.full_name,
    action: "CHECK_IN",
    targetType: "attendance",
    description: `${user.full_name} melakukan absensi masuk pukul ${now.timeStr} WIB.`,
  });

  return NextResponse.json({
    message: `Absensi masuk berhasil dicatat pada pukul ${now.timeStr} WIB.`,
    check_in_time: now.timeStr,
  });
}
