import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireAdmin } from "@/lib/auth";
import { normalizeTimeHHMM } from "@/lib/wib";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const res = await query("SELECT * FROM attendance_settings LIMIT 1");
  const s = res.rows[0];
  return NextResponse.json({
    check_in_start: normalizeTimeHHMM(s.check_in_start),
    check_in_end: normalizeTimeHHMM(s.check_in_end),
    check_out_start: normalizeTimeHHMM(s.check_out_start),
    check_out_end: normalizeTimeHHMM(s.check_out_end),
    updated_at: s.updated_at,
  });
}

export async function PUT(request) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const body = await request.json();
  const ciStart = normalizeTimeHHMM(body.check_in_start);
  const ciEnd = normalizeTimeHHMM(body.check_in_end);
  const coStart = normalizeTimeHHMM(body.check_out_start);
  const coEnd = normalizeTimeHHMM(body.check_out_end);

  if (ciEnd <= ciStart) {
    return NextResponse.json(
      { detail: "Batas akhir absensi masuk harus lebih besar dari waktu mulai masuk." },
      { status: 400 }
    );
  }
  if (coEnd <= coStart) {
    return NextResponse.json(
      { detail: "Batas akhir absensi pulang harus lebih besar dari waktu mulai pulang." },
      { status: 400 }
    );
  }
  if (coStart <= ciEnd) {
    return NextResponse.json(
      { detail: "Waktu mulai absensi pulang harus setelah batas akhir absensi masuk." },
      { status: 400 }
    );
  }

  const res = await query(
    `UPDATE attendance_settings
     SET check_in_start = $1, check_in_end = $2, check_out_start = $3, check_out_end = $4,
         updated_at = NOW(), updated_by = $5
     RETURNING *`,
    [ciStart, ciEnd, coStart, coEnd, admin.id]
  );

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "UPDATE_SETTINGS",
    targetType: "attendance_settings",
    targetId: res.rows[0].id,
    description: `Admin mengubah jadwal absensi: Masuk ${ciStart}–${ciEnd} WIB, Pulang ${coStart}–${coEnd} WIB.`,
  });

  return NextResponse.json({
    check_in_start: ciStart,
    check_in_end: ciEnd,
    check_out_start: coStart,
    check_out_end: coEnd,
    updated_at: res.rows[0].updated_at,
  });
}
