# Sistem Informasi Absensi Anak Magang — PLN UP3 Tanjung Karang

Aplikasi web full-stack **Next.js (App Router)** + **Neon PostgreSQL** untuk pengelolaan absensi, pengajuan izin/sakit, persetujuan akun, manajemen periode magang, dan rekapitulasi laporan Excel (`.xlsx`) di lingkungan **PT PLN (Persero) UP3 Tanjung Karang**.

## Teknologi
- **Full-Stack Framework**: Next.js 15 (App Router + API Routes)
- **Database**: Neon PostgreSQL (`pg`) — inisialisasi tabel & seed data otomatis saat pertama kali diakses
- **Autentikasi**: JWT (`jose`) + Password Hashing (`bcryptjs`)
- **UI/UX**: Tailwind CSS, Recharts, Lucide Icons, Sidebar Navigation untuk Admin & Anak Magang
- **Export Excel**: `exceljs` (`.xlsx`)
- **Zona Waktu**: Server-side `Asia/Jakarta` (WIB)

## Cara Menjalankan

1. **Konfigurasi Database Neon**
   Salin `web/.env.example` menjadi `web/.env.local`, lalu isi `DATABASE_URL` dengan connection string dari dashboard [Neon](https://console.neon.tech):
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
   JWT_SECRET="pln-up3-tanjung-karang-absensi-secret-key-2026"
   ```

2. **Install & Jalankan Server**
   ```powershell
   cd web
   npm install
   npm run dev
   ```
   Buka `http://localhost:3000` di browser.

## Akun Default (Auto-Seed)
- **Admin**: `admin` / `admin123` (atau `admin@pln-up3tk.co.id`)
- **Anak Magang (Aktif)**: `ahmad.fauzi`, `siti.rahma`, `budi.santoso` / `magang123`
- **Anak Magang (Menunggu Persetujuan)**: `dewi.lestari` / `magang123`
