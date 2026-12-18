import bcrypt from "bcryptjs";
import { query } from "./db";
import { addDaysIso, getWibParts } from "./wib";

let initializedPromise = null;

export async function ensureDbInitialized() {
  if (!initializedPromise) {
    initializedPromise = runInit().catch((err) => {
      initializedPromise = null;
      throw err;
    });
  }
  return initializedPromise;
}

async function runInit() {
  // Create tables in Neon PostgreSQL if they don't exist
  await query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      email VARCHAR(120) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'intern',
      account_status VARCHAR(20) NOT NULL DEFAULT 'pending',
      rejection_reason TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS intern_profiles (
      id SERIAL PRIMARY KEY,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      full_name VARCHAR(120) NOT NULL,
      nim_npm VARCHAR(50) NOT NULL,
      university VARCHAR(150) NOT NULL,
      faculty VARCHAR(120) NOT NULL,
      major VARCHAR(120) NOT NULL,
      phone VARCHAR(30) NOT NULL,
      address TEXT NOT NULL,
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      photo_url VARCHAR(255),
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date DATE NOT NULL,
      check_in_time VARCHAR(16),
      check_out_time VARCHAR(16),
      status VARCHAR(20) NOT NULL DEFAULT 'Hadir',
      notes TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, date)
    );

    CREATE TABLE IF NOT EXISTS leave_requests (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      leave_type VARCHAR(20) NOT NULL,
      leave_date DATE NOT NULL,
      reason TEXT NOT NULL,
      attachment_url VARCHAR(255),
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      admin_notes TEXT,
      reviewed_by INTEGER REFERENCES users(id),
      reviewed_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS attendance_settings (
      id SERIAL PRIMARY KEY,
      check_in_start VARCHAR(8) NOT NULL DEFAULT '07:00',
      check_in_end VARCHAR(8) NOT NULL DEFAULT '08:00',
      check_out_start VARCHAR(8) NOT NULL DEFAULT '16:00',
      check_out_end VARCHAR(8) NOT NULL DEFAULT '16:30',
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_by INTEGER REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id SERIAL PRIMARY KEY,
      actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      actor_name VARCHAR(120) NOT NULL,
      action VARCHAR(100) NOT NULL,
      target_type VARCHAR(50),
      target_id INTEGER,
      description TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  // Seed default attendance settings
  const settingRes = await query("SELECT id FROM attendance_settings LIMIT 1");
  if (settingRes.rowCount === 0) {
    await query(
      `INSERT INTO attendance_settings (check_in_start, check_in_end, check_out_start, check_out_end)
       VALUES ('07:00', '08:00', '16:00', '16:30')`
    );
  }

  // Seed default Admin
  const adminRes = await query("SELECT id FROM users WHERE role = 'admin' LIMIT 1");
  let adminId;
  if (adminRes.rowCount === 0) {
    const adminHash = await bcrypt.hash("admin123", 10);
    const ins = await query(
      `INSERT INTO users (username, email, password_hash, role, account_status)
       VALUES ('admin', 'admin@pln-up3tk.co.id', $1, 'admin', 'active')
       RETURNING id`,
      [adminHash]
    );
    adminId = ins.rows[0].id;
  } else {
    adminId = adminRes.rows[0].id;
  }

  // Seed sample interns if none exist
  const internCount = await query("SELECT id FROM users WHERE role = 'intern' LIMIT 1");
  if (internCount.rowCount === 0) {
    const today = getWibParts().dateStr;
    const startActive = addDaysIso(today, -45);
    const endActive = addDaysIso(today, 75);
    const internHash = await bcrypt.hash("magang123", 10);

    const samples = [
      {
        username: "ahmad.fauzi",
        email: "ahmad.fauzi@unila.ac.id",
        status: "active",
        full_name: "Ahmad Fauzi",
        nim_npm: "2215061012",
        university: "Universitas Lampung",
        faculty: "Fakultas Teknik",
        major: "Teknik Informatika",
        phone: "081272001122",
        address: "Jl. Prof. Dr. Ir. Sumantri Brojonegoro No. 1, Bandar Lampung",
        start_date: startActive,
        end_date: endActive,
      },
      {
        username: "siti.rahma",
        email: "siti.rahma@itera.ac.id",
        status: "active",
        full_name: "Siti Rahmawati",
        nim_npm: "121140045",
        university: "Institut Teknologi Sumatera",
        faculty: "Fakultas Teknologi Industri",
        major: "Teknik Elektro",
        phone: "081369002233",
        address: "Jl. Terusan Ryacudu, Way Huwi, Lampung Selatan",
        start_date: startActive,
        end_date: endActive,
      },
      {
        username: "budi.santoso",
        email: "budi.santoso@teknokrat.ac.id",
        status: "active",
        full_name: "Budi Santoso",
        nim_npm: "21312088",
        university: "Universitas Teknokrat Indonesia",
        faculty: "Fakultas Teknik dan Ilmu Komputer",
        major: "Sistem Informasi",
        phone: "085268003344",
        address: "Jl. ZA. Pagar Alam No. 9-11, Kedaton, Bandar Lampung",
        start_date: startActive,
        end_date: endActive,
      },
      {
        username: "dewi.lestari",
        email: "dewi.lestari@polinela.ac.id",
        status: "pending",
        full_name: "Dewi Lestari",
        nim_npm: "22753019",
        university: "Politeknik Negeri Lampung",
        faculty: "Ekonomi dan Bisnis",
        major: "Manajemen Informatika",
        phone: "082177004455",
        address: "Jl. Soekarno Hatta No. 10, Rajabasa, Bandar Lampung",
        start_date: today,
        end_date: addDaysIso(today, 90),
      },
    ];

    const createdIds = [];
    for (const item of samples) {
      const uRes = await query(
        `INSERT INTO users (username, email, password_hash, role, account_status)
         VALUES ($1, $2, $3, 'intern', $4) RETURNING id`,
        [item.username, item.email, internHash, item.status]
      );
      const uid = uRes.rows[0].id;
      createdIds.push(uid);
      await query(
        `INSERT INTO intern_profiles (user_id, full_name, nim_npm, university, faculty, major, phone, address, start_date, end_date)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          uid,
          item.full_name,
          item.nim_npm,
          item.university,
          item.faculty,
          item.major,
          item.phone,
          item.address,
          item.start_date,
          item.end_date,
        ]
      );
    }

    // Seed sample today attendance
    await query(
      `INSERT INTO attendance (user_id, date, check_in_time, status)
       VALUES ($1, $2, '07:22:00', 'Hadir')`,
      [createdIds[0], today]
    );
    await query(
      `INSERT INTO attendance (user_id, date, status, notes)
       VALUES ($1, $2, 'Izin', 'Keperluan bimbingan skripsi di kampus')`,
      [createdIds[1], today]
    );

    // Seed sample leave requests
    await query(
      `INSERT INTO leave_requests (user_id, leave_type, leave_date, reason, status, admin_notes, reviewed_by, reviewed_at)
       VALUES ($1, 'Izin', $2, 'Keperluan bimbingan skripsi di kampus', 'approved', 'Disetujui, harap melapor kembali besok.', $3, NOW())`,
      [createdIds[1], today, adminId]
    );
    await query(
      `INSERT INTO leave_requests (user_id, leave_type, leave_date, reason, status)
       VALUES ($1, 'Sakit', $2, 'Flu dan batuk, sedang beristirahat.', 'pending')`,
      [createdIds[2], today]
    );

    await query(
      `INSERT INTO activity_logs (actor_id, actor_name, action, target_type, description)
       VALUES ($1, 'Admin PLN UP3', 'SYSTEM_INIT', 'system', 'Inisialisasi sistem absensi anak magang PLN UP3 Tanjung Karang (Neon DB).')`,
      [adminId]
    );
  }
}
