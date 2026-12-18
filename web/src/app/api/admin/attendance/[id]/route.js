import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireAdmin, toIsoDate } from "@/lib/auth";

export async function PUT(request, { params }) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const { id } = await params;
  const attId = Number(id);
  const body = await request.json();

  if (!["Hadir", "Izin", "Sakit", "Alpha"].includes(body.status)) {
    return NextResponse.json({ detail: "Status tidak valid." }, { status: 400 });
  }

  const curRes = await query(
    `SELECT a.*, p.full_name
     FROM attendance a
     JOIN intern_profiles p ON p.user_id = a.user_id
     WHERE a.id = $1`,
    [attId]
  );
  if (curRes.rowCount === 0) {
    return NextResponse.json(
      { detail: "Data absensi tidak ditemukan." },
      { status: 404 }
    );
  }
  const cur = curRes.rows[0];
  const notes =
    body.notes !== undefined ? String(body.notes).trim() : cur.notes;

  await query(
    `UPDATE attendance SET status = $1, notes = $2, updated_at = NOW() WHERE id = $3`,
    [body.status, notes, attId]
  );

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "UPDATE_ATTENDANCE",
    targetType: "attendance",
    targetId: attId,
    description: `Admin mengubah status absensi ${cur.full_name} (${toIsoDate(cur.date)}) dari ${cur.status} menjadi ${body.status}.`,
  });

  return NextResponse.json({ message: "Status absensi berhasil diperbarui." });
}
