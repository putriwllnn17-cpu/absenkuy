import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireAdmin } from "@/lib/auth";

export async function POST(request, { params }) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const { id } = await params;
  const userId = Number(id);
  const body = await request.json();
  const action = body.action;
  const rejectionReason = String(body.rejection_reason || "").trim();

  const uRes = await query(
    `SELECT u.id, u.username, p.full_name
     FROM users u
     LEFT JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.role = 'intern'`,
    [userId]
  );
  if (uRes.rowCount === 0) {
    return NextResponse.json(
      { detail: "Data pendaftar tidak ditemukan." },
      { status: 404 }
    );
  }

  const target = uRes.rows[0];
  const name = target.full_name || target.username;
  let newStatus = "active";
  let desc = "";
  let act = "";

  if (action === "approve") {
    await query(
      `UPDATE users SET account_status = 'active', rejection_reason = NULL, updated_at = NOW() WHERE id = $1`,
      [userId]
    );
    desc = `Admin menyetujui pendaftaran akun ${name}.`;
    act = "APPROVE_REGISTRATION";
  } else if (action === "reject") {
    if (!rejectionReason) {
      return NextResponse.json(
        { detail: "Keterangan penolakan wajib diisi jika pendaftaran ditolak." },
        { status: 400 }
      );
    }
    newStatus = "rejected";
    await query(
      `UPDATE users SET account_status = 'rejected', rejection_reason = $1, updated_at = NOW() WHERE id = $2`,
      [rejectionReason, userId]
    );
    desc = `Admin menolak pendaftaran akun ${name}. Alasan: ${rejectionReason}`;
    act = "REJECT_REGISTRATION";
  } else {
    return NextResponse.json({ detail: "Aksi tidak valid." }, { status: 400 });
  }

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: act,
    targetType: "user",
    targetId: userId,
    description: desc,
  });

  return NextResponse.json({ message: desc, account_status: newStatus });
}
