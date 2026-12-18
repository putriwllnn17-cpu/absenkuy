import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireAdmin, toIsoDate } from "@/lib/auth";

export async function POST(request, { params }) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const { id } = await params;
  const leaveId = Number(id);
  const body = await request.json();
  const action = body.action;
  const adminNotes = body.admin_notes ? String(body.admin_notes).trim() : null;

  const reqRes = await query(
    `SELECT lr.*, p.full_name
     FROM leave_requests lr
     JOIN intern_profiles p ON p.user_id = lr.user_id
     WHERE lr.id = $1`,
    [leaveId]
  );
  if (reqRes.rowCount === 0) {
    return NextResponse.json(
      { detail: "Pengajuan izin/sakit tidak ditemukan." },
      { status: 404 }
    );
  }
  const reqRow = reqRes.rows[0];
  const leaveDate = toIsoDate(reqRow.leave_date);
  let desc = "";
  let newStatus = "approved";

  if (action === "approve") {
    await query(
      `UPDATE leave_requests
       SET status = 'approved', admin_notes = $1, reviewed_by = $2, reviewed_at = NOW()
       WHERE id = $3`,
      [adminNotes, admin.id, leaveId]
    );
    await query(
      `INSERT INTO attendance (user_id, date, status, notes)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, date) DO UPDATE
       SET status = EXCLUDED.status, notes = EXCLUDED.notes, updated_at = NOW()`,
      [reqRow.user_id, leaveDate, reqRow.leave_type, reqRow.reason]
    );
    desc = `Admin menyetujui pengajuan ${reqRow.leave_type} ${reqRow.full_name} untuk tanggal ${leaveDate}.`;
  } else if (action === "reject") {
    newStatus = "rejected";
    await query(
      `UPDATE leave_requests
       SET status = 'rejected', admin_notes = $1, reviewed_by = $2, reviewed_at = NOW()
       WHERE id = $3`,
      [adminNotes, admin.id, leaveId]
    );
    desc = `Admin menolak pengajuan ${reqRow.leave_type} ${reqRow.full_name} untuk tanggal ${leaveDate}.`;
  } else {
    return NextResponse.json({ detail: "Aksi tidak valid." }, { status: 400 });
  }

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "REVIEW_LEAVE",
    targetType: "leave_request",
    targetId: leaveId,
    description: desc,
  });

  return NextResponse.json({ message: desc, status: newStatus });
}
