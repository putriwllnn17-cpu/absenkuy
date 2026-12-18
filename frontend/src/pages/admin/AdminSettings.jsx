import React, { useEffect, useState } from "react";
import { Clock, Save } from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";

export default function AdminSettings() {
  const { showToast } = useToast();
  const [form, setForm] = useState({
    check_in_start: "07:00",
    check_in_end: "08:00",
    check_out_start: "16:00",
    check_out_end: "16:30",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get("/admin/settings")
      .then((res) => {
        setForm({
          check_in_start: res.data.check_in_start,
          check_in_end: res.data.check_in_end,
          check_out_start: res.data.check_out_start,
          check_out_end: res.data.check_out_end,
        });
      })
      .catch(() => showToast("Gagal memuat pengaturan jam absensi.", "error"))
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put("/admin/settings", form);
      showToast("Pengaturan jam absensi berhasil diperbarui!", "success");
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal menyimpan pengaturan.", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="py-16 text-center text-sm text-slate-500">Memuat pengaturan...</div>;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">
          Pengaturan Jam Absensi (WIB)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Atur rentang waktu tombol Absensi Masuk dan Absensi Pulang berdasarkan waktu server Asia/Jakarta (WIB).
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        <div className="p-4 rounded-xl bg-pln-sky/70 border border-sky-200 flex items-start gap-3 text-xs text-pln-blue-dark">
          <Clock className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            Tombol absensi pada dashboard anak magang hanya akan aktif di dalam rentang waktu
            berikut. Di luar jadwal ini, tombol otomatis dinonaktifkan oleh server.
          </div>
        </div>

        <div className="space-y-4">
          <h3 className="text-sm font-bold text-pln-blue uppercase tracking-wider">
            Absensi Masuk
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Waktu Mulai Masuk (WIB)
              </label>
              <input
                type="time"
                required
                value={form.check_in_start}
                onChange={(e) => setForm({ ...form, check_in_start: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Batas Akhir Masuk (WIB)
              </label>
              <input
                type="time"
                required
                value={form.check_in_end}
                onChange={(e) => setForm({ ...form, check_in_end: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        <hr className="border-slate-100" />

        <div className="space-y-4">
          <h3 className="text-sm font-bold text-pln-blue uppercase tracking-wider">
            Absensi Pulang
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Waktu Mulai Pulang (WIB)
              </label>
              <input
                type="time"
                required
                value={form.check_out_start}
                onChange={(e) => setForm({ ...form, check_out_start: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Batas Akhir Pulang (WIB)
              </label>
              <input
                type="time"
                required
                value={form.check_out_end}
                onChange={(e) => setForm({ ...form, check_out_end: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pln-blue hover:bg-pln-blue-dark text-white text-sm font-semibold shadow-sm transition disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {saving ? "Menyimpan..." : "Simpan Pengaturan"}
          </button>
        </div>
      </form>
    </div>
  );
}
