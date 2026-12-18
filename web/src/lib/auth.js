import { SignJWT, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { query } from "./db";
import { ensureDbInitialized } from "./initDb";
import { getWibParts } from "./wib";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "pln-up3-tanjung-karang-absensi-secret-key-2026"
);

export async function signToken(payload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(SECRET);
}

export async function verifyToken(token) {
  const { payload } = await jwtVerify(token, SECRET);
  return payload;
}

export async function logActivity({
  actorId = null,
  actorName,
  action,
  targetType = null,
  targetId = null,
  description,
}) {
  await query(
    `INSERT INTO activity_logs (actor_id, actor_name, action, target_type, target_id, description)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [actorId, actorName, action, targetType, targetId, description]
  );
}

export function validateInternAccess(userRow) {
  if (userRow.account_status === "pending") {
    return "Akun Anda sedang menunggu persetujuan admin.";
  }
  if (userRow.account_status === "rejected") {
    const reason = userRow.rejection_reason
      ? ` Alasan: ${userRow.rejection_reason}`
      : "";
    return `Pendaftaran akun Anda ditolak.${reason}`;
  }
  if (userRow.account_status !== "active") {
    return "Akun Anda tidak aktif. Silakan hubungi admin PLN UP3 Tanjung Karang.";
  }
  if (!userRow.start_date || !userRow.end_date) {
    return "Profil anak magang belum lengkap.";
  }
  const todayWib = getWibParts().dateStr;
  const startDate = toIsoDate(userRow.start_date);
  const endDate = toIsoDate(userRow.end_date);

  if (todayWib < startDate) {
    return `Periode magang Anda belum dimulai. Akses dibuka mulai ${startDate}.`;
  }
  if (todayWib > endDate) {
    return `Periode magang Anda telah berakhir pada ${endDate}. Akun otomatis dinonaktifkan.`;
  }
  return null;
}

export function toIsoDate(val) {
  if (!val) return "";
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  return String(val).slice(0, 10);
}

export async function getAuthUser(request) {
  await ensureDbInitialized();
  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) {
    return {
      error: NextResponse.json(
        { detail: "Autentikasi diperlukan. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }

  let payload;
  try {
    payload = await verifyToken(token);
  } catch {
    return {
      error: NextResponse.json(
        { detail: "Token tidak valid atau telah kedaluwarsa." },
        { status: 401 }
      ),
    };
  }

  const res = await query(
    `SELECT u.*, p.full_name, p.nim_npm, p.university, p.faculty, p.major,
            p.phone, p.address, p.start_date, p.end_date, p.photo_url
     FROM users u
     LEFT JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.id = $1`,
    [Number(payload.sub)]
  );

  if (res.rowCount === 0) {
    return {
      error: NextResponse.json(
        { detail: "Pengguna tidak ditemukan." },
        { status: 401 }
      ),
    };
  }

  return { user: res.rows[0] };
}

export async function requireAdmin(request) {
  const { user, error } = await getAuthUser(request);
  if (error) return { error };
  if (user.role !== "admin") {
    return {
      error: NextResponse.json(
        { detail: "Akses ditolak. Halaman ini khusus Admin." },
        { status: 403 }
      ),
    };
  }
  if (user.account_status !== "active") {
    return {
      error: NextResponse.json(
        { detail: "Akun admin tidak aktif." },
        { status: 403 }
      ),
    };
  }
  return { user };
}

export async function requireActiveIntern(request) {
  const { user, error } = await getAuthUser(request);
  if (error) return { error };
  if (user.role !== "intern") {
    return {
      error: NextResponse.json(
        { detail: "Akses ditolak. Halaman ini khusus Anak Magang." },
        { status: 403 }
      ),
    };
  }
  const accessErr = validateInternAccess(user);
  if (accessErr) {
    return {
      error: NextResponse.json({ detail: accessErr }, { status: 403 }),
    };
  }
  return { user };
}
