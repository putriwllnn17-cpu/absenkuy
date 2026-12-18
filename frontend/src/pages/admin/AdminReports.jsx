import React, { useEffect, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

export default function AdminReports() {
  const { showToast } = useToast();
  const today = new Date();
  const [reportType, setReportType] = useState("monthly");
  const [targetDate, setTargetDate] = useState(today.toISOString().slice(0, 10));
  const [month, setMonth] = useState(String(today.getMonth() + 1));
  const [year, setYear] = useState(String(today.getFullYear()));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [userId, setUserId] = useState("");

  const [interns, setInterns] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api
      .get("/admin/interns")
      .then((res) => setInterns(res.data))
      .catch(() => {});
  }, []);

  const buildParams = () => {
    const params = { report_type: reportType };
    if (reportType === "daily" || reportType === "weekly") {
      if (targetDate) params.target_date = targetDate;
    } else if (reportType === "monthly") {
      params.month = month;
      params.year = year;
    } else if (reportType === "custom") {
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
    }
    if (userId) params.user_id = userId;
    return params;
  };

  const fetchPreview = async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/reports", { params: buildParams() });
      setReport(res.data);
    } catch {
      showToast("Gagal memuat rekapitulasi absensi.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPreview();
  }, [reportType, month, year, userId]);

  const handleExportExcel = async () => {
    try {
      const res = await api.get("/admin/reports/export", {
        params: buildParams(),
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Rekap_Absensi_PLN_UP3TK_${reportType}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showToast("File Excel (.xlsx) berhasil diunduh!", "success");
    } catch {
      showToast("Gagal mengunduh file Excel.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Rekapitulasi & Export Excel
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Buat laporan harian, mingguan, bulanan, atau periode tertentu dan unduh dalam format .xlsx.
          </p>
        </div>

        <button
          onClick={handleExportExcel}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold shadow-sm transition"
        >
          <Download className="w-4 h-4" />
          Export Excel (.xlsx)
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Jenis Rekap
          </label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="daily">Harian</option>
            <option value="weekly">Mingguan</option>
            <option value="monthly">Bulanan</option>
            <option value="custom">Periode Tertentu</option>
          </select>
        </div>

        {(reportType === "daily" || reportType === "weekly") && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih Tanggal
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
            />
          </div>
        )}

        {reportType === "monthly" && (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bulan
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    Bulan {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tahun
              </label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </>
        )}

        {reportType === "custom" && (
          <>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Anak Magang
          </label>
          <select
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Seluruh Anak Magang</option>
            {interns.map((i) => (
              <option key={i.id} value={i.id}>
                {i.full_name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={fetchPreview}
          className="px-4 py-2 rounded-xl bg-pln-blue text-white font-semibold text-sm hover:bg-pln-blue-dark"
        >
          Tampilkan Rekap
        </button>
      </div>

      {/* Summary & Preview Table */}
      {report && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FileSpreadsheet className="w-4 h-4 text-pln-blue" />
              Periode: {report.start_date} s/d {report.end_date} ({report.total_records} data)
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span className="text-emerald-700">Hadir: {report.summary.Hadir}</span>
              <span className="text-sky-700">Izin: {report.summary.Izin}</span>
              <span className="text-amber-700">Sakit: {report.summary.Sakit}</span>
              <span className="text-rose-700">Alpha: {report.summary.Alpha}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Nama Anak Magang</th>
                  <th className="px-5 py-3">NIM / NPM</th>
                  <th className="px-5 py-3">Universitas</th>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Jam Masuk</th>
                  <th className="px-5 py-3">Jam Pulang</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                      Memuat laporan...
                    </td>
                  </tr>
                ) : report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400">
                      Tidak ada data pada periode yang dipilih.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((r, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">{r.full_name}</td>
                      <td className="px-5 py-3">{r.nim_npm}</td>
                      <td className="px-5 py-3 text-slate-600">{r.university}</td>
                      <td className="px-5 py-3">{r.date}</td>
                      <td className="px-5 py-3 tabular-nums">{r.check_in_time}</td>
                      <td className="px-5 py-3 tabular-nums">{r.check_out_time}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={r.status} />
                      </td>
                      <td className="px-5 py-3 text-slate-600">{r.notes}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
