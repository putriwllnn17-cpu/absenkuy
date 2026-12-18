import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { logActivity, requireAdmin, toIsoDate } from "@/lib/auth";
import { getWibParts } from "@/lib/wib";

export async function GET(request, { params }) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { id } = await params;
  const userId = Number(id);

  const res = await query(
    `SELECT u.id, u.username, u.email, u.role, u.account_status, u.rejection_reason, u.created_at,
            p.full_name, p.nim_npm, p.university, p.faculty, p.major, p.phone, p.address,
            p.start_date, p.end_date, p.photo_url
     FROM users u
     JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.role = 'intern'`,
    [userId]
  );

  if (res.rowCount === 0) {
    return NextResponse.json(
      { detail: "Data anak magang tidak ditemukan." },
      { status: 404 }
    );
  }

  const r = res.rows[0];
  const today = getWibParts().dateStr;
  const start = toIsoDate(r.start_date);
  const end = toIsoDate(r.end_date);

  const attRes = await query(
    `SELECT * FROM attendance WHERE user_id = $1 ORDER BY date DESC`,
    [userId]
  );

  const summary = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
  for (const a of attRes.rows) {
    if (summary[a.status] !== undefined) summary[a.status] += 1;
  }

  return NextResponse.json({
    intern: {
      ...r,
      start_date: start,
      end_date: end,
      is_period_active:
        r.account_status === "active" && start <= today && today <= end,
    },
    summary,
    recent_attendance: attRes.rows.slice(0, 30).map((a) => ({
      id: a.id,
      date: toIsoDate(a.date),
      check_in_time: a.check_in_time,
      check_out_time: a.check_out_time,
      status: a.status,
      notes: a.notes,
    })),
  });
}

export async function PUT(request, { params }) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const { id } = await params;
  const userId = Number(id);
  const body = await request.json();

  const existingRes = await query(
    `SELECT u.*, p.full_name, p.nim_npm, p.university, p.faculty, p.major, p.phone, p.address, p.start_date, p.end_date
     FROM users u
     JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.role = 'intern'`,
    [userId]
  );
  if (existingRes.rowCount === 0) {
    return NextResponse.json(
      { detail: "Data anak magang tidak ditemukan." },
      { status: 404 }
    );
  }
  const cur = existingRes.rows[0];

  const username = body.username ? String(body.username).trim() : cur.username;
  const email = body.email ? String(body.email).trim().toLowerCase() : cur.email;
  const accountStatus = body.account_status || cur.account_status;

  if (username !== cur.username) {
    const dup = await query(
      "SELECT id FROM users WHERE username = $1 AND id != $2",
      [username, userId]
    );
    if (dup.rowCount > 0) {
      return NextResponse.json(
        { detail: "Username sudah digunakan." },
        { status: 409 }
      );
    }
  }
  if (email !== cur.email) {
    const dup = await query(
      "SELECT id FROM users WHERE LOWER(email) = LOWER($1) AND id != $2",
      [email, userId]
    );
    if (dup.rowCount > 0) {
      return NextResponse.json(
        { detail: "Email sudah digunakan." },
        { status: 409 }
      );
    }
  }

  const startDate = body.start_date || toIsoDate(cur.start_date);
  const endDate = body.end_date || toIsoDate(cur.end_date);
  if (endDate < startDate) {
    return NextResponse.json(
      { detail: "Tanggal selesai magang tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  let passwordHash = cur.password_hash;
  if (body.password) {
    passwordHash = await bcrypt.hash(String(body.password), 10);
  }

  await query(
    `UPDATE users SET username = $1, email = $2, password_hash = $3, account_status = $4, updated_at = NOW()
     WHERE id = $5`,
    [username, email, passwordHash, accountStatus, userId]
  );

  const fullName = body.full_name ? String(body.full_name).trim() : cur.full_name;
  await query(
    `UPDATE intern_profiles
     SET full_name = $1, nim_npm = $2, university = $3, faculty = $4, major = $5,
         phone = $6, address = $7, start_date = $8, end_date = $9, updated_at = NOW()
     WHERE user_id = $10`,
    [
      fullName,
      body.nim_npm ? String(body.nim_npm).trim() : cur.nim_npm,
      body.university ? String(body.university).trim() : cur.university,
      body.faculty ? String(body.faculty).trim() : cur.faculty,
      body.major ? String(body.major).trim() : cur.major,
      body.phone ? String(body.phone).trim() : cur.phone,
      body.address ? String(body.address).trim() : cur.address,
      startDate,
      endDate,
      userId,
    ]
  );

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "UPDATE_INTERN",
    targetType: "user",
    targetId: userId,
    description: `Admin memperbarui data & periode magang ${fullName} (${startDate} s/d ${endDate}).`,
  });

  return NextResponse.json({ message: "Data anak magang berhasil diperbarui." });
}

export async function DELETE(request, { params }) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const { id } = await params;
  const userId = Number(id);

  const res = await query(
    `SELECT u.id, u.username, p.full_name
     FROM users u
     LEFT JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.id = $1 AND u.role = 'intern'`,
    [userId]
  );
  if (res.rowCount === 0) {
    return NextResponse.json(
      { detail: "Data anak magang tidak ditemukan." },
      { status: 404 }
    );
  }

  const name = res.rows[0].full_name || res.rows[0].username;
  await query("DELETE FROM users WHERE id = $1", [userId]);

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "DELETE_INTERN",
    targetType: "user",
    targetId: userId,
    description: `Admin menghapus akun anak magang: ${name}.`,
  });

  return NextResponse.json({ message: `Akun ${name} berhasil dihapus.` });
}
