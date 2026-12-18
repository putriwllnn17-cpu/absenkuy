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
  const coStart = normalizeTimeHHMM(setting.check_out_start);
  const coEnd = normalizeTimeHHMM(setting.check_out_end);

  const attRes = await query(
    "SELECT * FROM attendance WHERE user_id = $1 AND date = $2",
    [user.id, now.dateStr]
  );
  if (attRes.rowCount === 0 || !attRes.rows[0].check_in_time) {
    return NextResponse.json(
      { detail: "Anda belum melakukan absensi masuk hari ini." },
      { status: 400 }
    );
  }

  const att = attRes.rows[0];
  if (att.status === "Izin" || att.status === "Sakit") {
    return NextResponse.json(
      { detail: `Anda tercatat ${att.status} pada hari ini.` },
      { status: 400 }
    );
  }
  if (att.check_out_time) {
    return NextResponse.json(
      { detail: "Anda sudah melakukan absensi pulang hari ini." },
      { status: 400 }
    );
  }

  if (now.hhmm < coStart) {
    return NextResponse.json(
      { detail: `Absensi pulang belum dibuka. Jadwal mulai pukul ${coStart} WIB.` },
      { status: 400 }
    );
  }
  if (now.hhmm > coEnd) {
    return NextResponse.json(
      { detail: `Batas waktu absensi pulang (${coEnd} WIB) telah berakhir.` },
      { status: 400 }
    );
  }

  await query(
    `UPDATE attendance SET check_out_time = $1, updated_at = NOW() WHERE id = $2`,
    [now.timeStr, att.id]
  );

  await logActivity({
    actorId: user.id,
    actorName: user.full_name,
    action: "CHECK_OUT",
    targetType: "attendance",
    targetId: att.id,
    description: `${user.full_name} melakukan absensi pulang pukul ${now.timeStr} WIB.`,
  });

  return NextResponse.json({
    message: `Absensi pulang berhasil dicatat pada pukul ${now.timeStr} WIB.`,
    check_out_time: now.timeStr,
  });
}
