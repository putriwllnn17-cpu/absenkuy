import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Eye, EyeOff, Upload, UserPlus } from "lucide-react";
import api from "../api/client";
import { useToast } from "../context/ToastContext";
import PlnLogo from "../components/PlnLogo";

export default function RegisterPage() {
  const { showToast } = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [photo, setPhoto] = useState(null);

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    full_name: "",
    nim_npm: "",
    university: "",
    faculty: "",
    major: "",
    phone: "",
    address: "",
    start_date: "",
    end_date: "",
  });

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photo) {
        fd.append("photo", photo);
      }
      await api.post("/auth/register", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setSubmitted(true);
      showToast("Pengajuan pendaftaran berhasil dikirim!", "success");
    } catch (err) {
      const msg = err.response?.data?.detail || "Gagal mengirim pendaftaran.";
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200/80 p-8 text-center">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">
            Pendaftaran Terkirim
          </h2>
          <p className="text-sm text-slate-500 leading-relaxed mb-6">
            Data pendaftaran Anda berstatus{" "}
            <span className="font-semibold text-amber-600">
              Menunggu Persetujuan Admin
            </span>
            . Setelah disetujui, Anda dapat login menggunakan akun yang telah dibuat.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-pln-blue hover:bg-pln-blue-dark text-white font-semibold text-sm transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Login
          </Link>
        </div>
      </div>
    );
  }

  const inputCls =
    "w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/20 focus:border-pln-blue";

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <PlnLogo />
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-pln-blue bg-white px-3.5 py-2 rounded-xl border border-slate-200/80 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Kembali ke Login
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-pln-blue via-pln-blue-light to-pln-yellow" />
          <div className="px-6 sm:px-8 pt-6 pb-4 border-b border-slate-100">
            <h1 className="text-lg font-bold text-slate-900">Registrasi Akun Anak Magang</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Lengkapi data diri Anda. Akun aktif setelah disetujui Admin PLN UP3 Tanjung Karang.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                Informasi Akun
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Username *
                  </label>
                  <input
                    name="username"
                    required
                    value={form.username}
                    onChange={handleChange}
                    placeholder="cth: ahmad.fauzi"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="nama@kampus.ac.id"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Password *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      required
                      minLength={6}
                      value={form.password}
                      onChange={handleChange}
                      placeholder="Min. 6 karakter"
                      className={`${inputCls} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <hr className="border-slate-100" />

            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                Data Diri & Akademik
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nama Lengkap *
                  </label>
                  <input name="full_name" required value={form.full_name} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    NIM / NPM *
                  </label>
                  <input name="nim_npm" required value={form.nim_npm} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Asal Universitas *
                  </label>
                  <input name="university" required value={form.university} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Fakultas *
                  </label>
                  <input name="faculty" required value={form.faculty} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Program Studi / Jurusan *
                  </label>
                  <input name="major" required value={form.major} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nomor HP / WhatsApp *
                  </label>
                  <input name="phone" required value={form.phone} onChange={handleChange} className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Alamat Lengkap *
                  </label>
                  <textarea name="address" rows={2} required value={form.address} onChange={handleChange} className={inputCls} />
                </div>
              </div>
            </div>

            <hr className="border-slate-100" />

            <div>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                Periode Magang & Foto
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tanggal Mulai *
                  </label>
                  <input type="date" name="start_date" required value={form.start_date} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Tanggal Selesai *
                  </label>
                  <input type="date" name="end_date" required value={form.end_date} onChange={handleChange} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Foto Profil (Opsional)
                  </label>
                  <label className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-slate-300 hover:border-pln-blue cursor-pointer text-xs text-slate-600 bg-slate-50/60">
                    <Upload className="w-4 h-4 text-pln-blue shrink-0" />
                    <span className="truncate">{photo ? photo.name : "Pilih foto (JPG/PNG)"}</span>
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => setPhoto(e.target.files?.[0] || null)} />
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-pln-blue hover:bg-pln-blue-dark text-white font-semibold text-sm transition disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                {submitting ? "Mengirim..." : "Kirim Pendaftaran"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
