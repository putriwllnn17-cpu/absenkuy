import React, { useEffect, useState } from "react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

const MONTHS = [
  { val: "", label: "Semua Bulan" },
  { val: "1", label: "Januari" },
  { val: "2", label: "Februari" },
  { val: "3", label: "Maret" },
  { val: "4", label: "April" },
  { val: "5", label: "Mei" },
  { val: "6", label: "Juni" },
  { val: "7", label: "Juli" },
  { val: "8", label: "Agustus" },
  { val: "9", label: "September" },
  { val: "10", label: "Oktober" },
  { val: "11", label: "November" },
  { val: "12", label: "Desember" },
];

export default function InternHistoryPage() {
  const { showToast } = useToast();
  const currentYear = new Date().getFullYear();
  const [month, setMonth] = useState("");
  const [year, setYear] = useState(String(currentYear));
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const params = {};
      if (month) params.month = month;
      if (year) params.year = year;
      const res = await api.get("/intern/attendance/history", { params });
      setRows(res.data);
    } catch {
      showToast("Gagal memuat riwayat absensi.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [month, year]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Riwayat Absensi Pribadi</h2>
          <p className="text-xs text-slate-500">
            Catatan kehadiran Anda selama magang di PLN UP3 Tanjung Karang.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
          >
            {MONTHS.map((m) => (
              <option key={m.val} value={m.val}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
          >
            <option value="">Semua Tahun</option>
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-6 py-3">Tanggal</th>
              <th className="px-6 py-3">Jam Masuk</th>
              <th className="px-6 py-3">Jam Pulang</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3">Keterangan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                  Memuat data...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                  Tidak ada data absensi untuk filter yang dipilih.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3.5 font-medium text-slate-800">{r.date}</td>
                  <td className="px-6 py-3.5 tabular-nums">{r.check_in_time || "-"}</td>
                  <td className="px-6 py-3.5 tabular-nums">{r.check_out_time || "-"}</td>
                  <td className="px-6 py-3.5">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-6 py-3.5 text-slate-600">{r.notes || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
