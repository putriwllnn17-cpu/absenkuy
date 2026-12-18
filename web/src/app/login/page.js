"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Lock, LogIn, User } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const { login } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSubmitting(true);
    try {
      const userData = await login(identifier, password);
      showToast(`Selamat datang, ${userData.full_name || userData.username}!`, "success");
      router.replace(userData.role === "admin" ? "/admin" : "/intern");
    } catch (err) {
      const msg =
        err.message ||
        "Gagal login. Periksa kembali username/email dan password Anda.";
      setErrorMsg(msg);
      showToast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F8FAFC] px-4 py-8 sm:px-6">
      <div />

      <div className="max-w-md w-full mx-auto my-8">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="h-1 bg-gradient-to-r from-pln-blue via-pln-blue-light to-pln-yellow" />
          <div className="p-7 sm:p-8">
            <div className="mb-6">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Masuk ke Sistem Absensi
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                PT PLN (Persero) UP3 Tanjung Karang
              </p>
            </div>

            {errorMsg && (
              <div className="mb-5 p-3 rounded-xl bg-rose-50/80 border border-rose-200/80 text-rose-700 text-xs font-medium">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Username atau Email
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Masukkan username atau email"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/20 focus:border-pln-blue"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-10 pr-11 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/20 focus:border-pln-blue"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                    aria-label="Tampilkan atau sembunyikan password"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-pln-blue hover:bg-pln-blue-dark text-white font-semibold text-sm transition disabled:opacity-60 mt-2"
              >
                <LogIn className="w-4 h-4" />
                {submitting ? "Memproses..." : "Masuk"}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-500">
                Anak magang baru?{" "}
                <Link
                  href="/register"
                  className="font-semibold text-pln-blue hover:text-pln-blue-dark hover:underline"
                >
                  Daftar Akun
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center text-[11px] text-slate-400">
        © {new Date().getFullYear()} PT PLN (Persero) UP3 Tanjung Karang
      </div>
    </div>
  );
}
