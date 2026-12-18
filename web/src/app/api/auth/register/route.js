import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { query } from "@/lib/db";
import { ensureDbInitialized } from "@/lib/initDb";
import { logActivity } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/upload";

export async function POST(request) {
  try {
    await ensureDbInitialized();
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
    const startDate = String(formData.get("start_date") || "").trim();
    const endDate = String(formData.get("end_date") || "").trim();
    const photo = formData.get("photo");

    if (username.length < 3) {
      return NextResponse.json(
        { detail: "Username minimal 3 karakter." },
        { status: 400 }
      );
    }
    if (password.length < 6) {
      return NextResponse.json(
        { detail: "Password minimal 6 karakter." },
        { status: 400 }
      );
    }
    if (!startDate || !endDate || endDate < startDate) {
      return NextResponse.json(
        { detail: "Tanggal selesai magang tidak boleh lebih awal dari tanggal mulai." },
        { status: 400 }
      );
    }

    const existing = await query(
      "SELECT id FROM users WHERE username = $1 OR LOWER(email) = LOWER($2) LIMIT 1",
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

    const passwordHash = await bcrypt.hash(password, 10);
    const uRes = await query(
      `INSERT INTO users (username, email, password_hash, role, account_status)
       VALUES ($1, $2, $3, 'intern', 'pending') RETURNING id`,
      [username, email, passwordHash]
    );
    const userId = uRes.rows[0].id;

    await query(
      `INSERT INTO intern_profiles
       (user_id, full_name, nim_npm, university, faculty, major, phone, address, start_date, end_date, photo_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        userId,
        fullName,
        nimNpm,
        university,
        faculty,
        major,
        phone,
        address,
        startDate,
        endDate,
        photoUrl,
      ]
    );

    await logActivity({
      actorId: userId,
      actorName: fullName,
      action: "REGISTER_INTERN",
      targetType: "user",
      targetId: userId,
      description: `Pengajuan pendaftaran akun baru oleh ${fullName} (${university}).`,
    });

    return NextResponse.json(
      {
        message:
          "Pendaftaran berhasil dikirim dan sedang menunggu persetujuan admin.",
        status: "pending",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { detail: err.message || "Gagal memproses pendaftaran." },
      { status: 500 }
    );
  }
}
