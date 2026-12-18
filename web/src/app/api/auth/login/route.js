import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { ensureDbInitialized } from "@/lib/initDb";
import { logActivity, signToken, validateInternAccess } from "@/lib/auth";

export async function POST(request) {
  try {
    await ensureDbInitialized();
    const body = await request.json();
    const identifier = String(body.identifier || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { detail: "Username/email dan password wajib diisi." },
        { status: 400 }
      );
    }

    const res = await query(
      `SELECT u.*, p.full_name, p.start_date, p.end_date, p.photo_url
       FROM users u
       LEFT JOIN intern_profiles p ON p.user_id = u.id
       WHERE u.username = $1 OR LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [identifier]
    );

    if (res.rowCount === 0) {
      return NextResponse.json(
        { detail: "Username/email atau password salah." },
        { status: 401 }
      );
    }

    const user = res.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return NextResponse.json(
        { detail: "Username/email atau password salah." },
        { status: 401 }
      );
    }

    if (user.role === "intern") {
      const accessErr = validateInternAccess(user);
      if (accessErr) {
        return NextResponse.json({ detail: accessErr }, { status: 403 });
      }
    } else if (user.account_status !== "active") {
      return NextResponse.json(
        { detail: "Akun admin tidak aktif." },
        { status: 403 }
      );
    }

    const token = await signToken({ sub: String(user.id), role: user.role });
    const fullName = user.full_name || "Admin PLN UP3";

    await logActivity({
      actorId: user.id,
      actorName: fullName,
      action: "LOGIN",
      targetType: "user",
      targetId: user.id,
      description: `${fullName} (${user.role}) berhasil login.`,
    });

    return NextResponse.json({
      access_token: token,
      token_type: "bearer",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        account_status: user.account_status,
        full_name: fullName,
        photo_url: user.photo_url || null,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { detail: err.message || "Terjadi kesalahan pada server." },
      { status: 500 }
    );
  }
}
