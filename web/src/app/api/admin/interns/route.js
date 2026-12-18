import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { logActivity, requireAdmin, toIsoDate } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/upload";
import { getWibParts } from "@/lib/wib";

function formatInternRow(r, today) {
  const start = toIsoDate(r.start_date);
  const end = toIsoDate(r.end_date);
  return {
    id: r.id,
    username: r.username,
    email: r.email,
    role: r.role,
    account_status: r.account_status,
    rejection_reason: r.rejection_reason,
    created_at: r.created_at,
    full_name: r.full_name,
    nim_npm: r.nim_npm,
    university: r.university,
    faculty: r.faculty,
    major: r.major,
    phone: r.phone,
    address: r.address,
    start_date: start,
    end_date: end,
    photo_url: r.photo_url,
    is_period_active:
      r.account_status === "active" && start <= today && today <= end,
  };
}

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const university = searchParams.get("university")?.trim();
  const major = searchParams.get("major")?.trim();
  const accountStatus = searchParams.get("account_status");
  const periodStatus = searchParams.get("period_status");

  const conditions = ["u.role = 'intern'"];
  const params = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(
      `(p.full_name ILIKE $${idx} OR p.nim_npm ILIKE $${idx} OR p.university ILIKE $${idx} OR p.major ILIKE $${idx} OR u.email ILIKE $${idx} OR u.username ILIKE $${idx})`
    );
  }
  if (university) {
    params.push(`%${university}%`);
    conditions.push(`p.university ILIKE $${params.length}`);
  }
  if (major) {
    params.push(`%${major}%`);
    conditions.push(`p.major ILIKE $${params.length}`);
  }
  if (accountStatus && accountStatus !== "all") {
    params.push(accountStatus);
    conditions.push(`u.account_status = $${params.length}`);
  }

  const res = await query(
    `SELECT u.id, u.username, u.email, u.role, u.account_status, u.rejection_reason, u.created_at,
            p.full_name, p.nim_npm, p.university, p.faculty, p.major, p.phone, p.address,
            p.start_date, p.end_date, p.photo_url
     FROM users u
     JOIN intern_profiles p ON p.user_id = u.id
     WHERE ${conditions.join(" AND ")}
     ORDER BY p.full_name ASC`,
    params
  );

  const today = getWibParts().dateStr;
  const rows = [];
  for (const r of res.rows) {
    const item = formatInternRow(r, today);
    if (periodStatus === "active" && !(item.start_date <= today && today <= item.end_date)) continue;
    if (periodStatus === "upcoming" && !(today < item.start_date)) continue;
    if (periodStatus === "expired" && !(today > item.end_date)) continue;
    rows.push(item);
  }

  return NextResponse.json(rows);
}

export async function POST(request) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const formData = await request.formData();
  const username = String(formData.get("username") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const fullName = String(formData.get("full_name") || "").trim();
  const nimNpm = String(formData.get("nim_npm") || "").trim();
  const university = String(formData.get("university") || "").trim();
  const faculty = String(formData.get("faculty") || "").trim();
  const major = String(formData.get("major") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const startDate = String(formData.get("start_date") || "");
  const endDate = String(formData.get("end_date") || "");
  const accountStatus = String(formData.get("account_status") || "active");
  const photo = formData.get("photo");

  if (!startDate || !endDate || endDate < startDate) {
    return NextResponse.json(
      { detail: "Tanggal selesai magang tidak boleh lebih awal dari tanggal mulai." },
      { status: 400 }
    );
  }

  const existing = await query(
    "SELECT id FROM users WHERE username = $1 OR LOWER(email) = LOWER($2)",
    [username, email]
  );
  if (existing.rowCount > 0) {
    return NextResponse.json(
      { detail: "Username atau email sudah terdaftar." },
      { status: 409 }
    );
  }

  let photoUrl = null;
  if (photo && typeof photo !== "string" && photo.name) {
    try {
      photoUrl = await saveUploadedFile(photo, "photos", [
        ".jpg",
        ".jpeg",
        ".png",
        ".webp",
      ]);
    } catch (uploadErr) {
      return NextResponse.json({ detail: uploadErr.message }, { status: 400 });
    }
  }

  const hash = await bcrypt.hash(password, 10);
  const uRes = await query(
    `INSERT INTO users (username, email, password_hash, role, account_status)
     VALUES ($1, $2, $3, 'intern', $4) RETURNING id, created_at`,
    [username, email, hash, accountStatus]
  );
  const uid = uRes.rows[0].id;

  await query(
    `INSERT INTO intern_profiles
     (user_id, full_name, nim_npm, university, faculty, major, phone, address, start_date, end_date, photo_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [uid, fullName, nimNpm, university, faculty, major, phone, address, startDate, endDate, photoUrl]
  );

  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "CREATE_INTERN",
    targetType: "user",
    targetId: uid,
    description: `Admin menambahkan anak magang: ${fullName} (${university}).`,
  });

  const today = getWibParts().dateStr;
  return NextResponse.json(
    formatInternRow(
      {
        id: uid,
        username,
        email,
        role: "intern",
        account_status: accountStatus,
        rejection_reason: null,
        created_at: uRes.rows[0].created_at,
        full_name: fullName,
        nim_npm: nimNpm,
        university,
        faculty,
        major,
        phone,
        address,
        start_date: startDate,
        end_date: endDate,
        photo_url: photoUrl,
      },
      today
    ),
    { status: 201 }
  );
}
