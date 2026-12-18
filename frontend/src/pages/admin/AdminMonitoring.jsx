import React, { useEffect, useState } from "react";
import { Check, Search, UserX, X } from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

export default function AdminMonitoring() {
  const { showToast } = useToast();
  const [tab, setTab] = useState("leaves"); // leaves | attendance | logs
  const [leaves, setLeaves] = useState([]);
  const [leaveFilter, setLeaveFilter] = useState("pending");

  const [attendance, setAttendance] = useState([]);
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [logs, setLogs] = useState([]);

  const loadLeaves = async () => {
    try {
      const res = await api.get("/admin/leave-requests", {
        params: { status_filter: leaveFilter },
      });
      setLeaves(res.data);
    } catch {
      showToast("Gagal memuat pengajuan izin/sakit.", "error");
    }
  };

  const loadAttendance = async () => {
    try {
      const params = { status_filter: statusFilter };
      if (q) params.q = q;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const res = await api.get("/admin/attendance", { params });
      setAttendance(res.data);
    } catch {
      showToast("Gagal memuat riwayat absensi.", "error");
    }
  };

  const loadLogs = async () => {
    try {
      const res = await api.get("/admin/activity-logs");
      setLogs(res.data);
    } catch {
      showToast("Gagal memuat log aktivitas.", "error");
    }
  };

  useEffect(() => {
    if (tab === "leaves") loadLeaves();
    if (tab === "attendance") loadAttendance();
    if (tab === "logs") loadLogs();
  }, [tab, leaveFilter, statusFilter]);

  const handleReviewLeave = async (id, action) => {
    const notes =
      action === "reject"
        ? window.prompt("Masukkan catatan penolakan (opsional):") || ""
        : "Disetujui oleh Admin";
    try {
      const res = await api.post(`/admin/leave-requests/${id}/review`, {
        action,
        admin_notes: notes,
      });
      showToast(res.data.message, action === "approve" ? "success" : "warning");
      loadLeaves();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal memproses pengajuan.", "error");
    }
  };

  const handleMarkAlphaToday = async () => {
    if (!window.confirm("Tandai semua anak magang aktif yang belum absen hari ini sebagai Alpha?")) {
      return;
    }
    try {
      const res = await api.post("/admin/attendance/mark-alpha");
      showToast(res.data.message, "success");
      loadAttendance();
    } catch {
      showToast("Gagal menandai Alpha.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Monitoring Absensi & Pengajuan Izin
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pantau riwayat absensi harian, proses izin/sakit, dan log perubahan sistem.
          </p>
        </div>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-sm">
          {[
            { id: "leaves", label: "Pengajuan Izin/Sakit" },
            { id: "attendance", label: "Riwayat Absensi" },
            { id: "logs", label: "Log Aktivitas" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                tab === t.id
                  ? "bg-pln-blue text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: LEAVE REQUESTS */}
      {tab === "leaves" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">
              Daftar Pengajuan Izin & Sakit
            </h3>
            <select
              value={leaveFilter}
              onChange={(e) => setLeaveFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
            >
              <option value="pending">Menunggu Persetujuan</option>
              <option value="approved">Disetujui</option>
              <option value="rejected">Ditolak</option>
              <option value="all">Semua</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Nama Anak Magang</th>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-5 py-3">Jenis</th>
                  <th className="px-5 py-3">Keterangan</th>
                  <th className="px-5 py-3">Bukti</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leaves.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                      Tidak ada pengajuan izin/sakit.
                    </td>
                  </tr>
                ) : (
                  leaves.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{l.full_name}</div>
                        <div className="text-xs text-slate-500">{l.university}</div>
                      </td>
                      <td className="px-5 py-3.5 font-medium">{l.leave_date}</td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={l.leave_type} />
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 max-w-xs">{l.reason}</td>
                      <td className="px-5 py-3.5">
                        {l.attachment_url ? (
                          <a
                            href={l.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-pln-blue hover:underline"
                          >
                            Lihat Bukti
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        {l.status === "pending" && (
                          <div className="inline-flex gap-1">
                            <button
                              onClick={() => handleReviewLeave(l.id, "approve")}
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50"
                              title="Setujui"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleReviewLeave(l.id, "reject")}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Tolak"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ATTENDANCE HISTORY */}
      {tab === "attendance" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap gap-3 items-center justify-between">
            <div className="flex flex-wrap gap-3 items-center flex-1">
              <div className="relative min-w-[200px] flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Cari nama atau universitas..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="all">Semua Status</option>
                <option value="Hadir">Hadir</option>
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Alpha">Alpha</option>
              </select>
              <button
                onClick={loadAttendance}
                className="px-4 py-2 rounded-xl bg-pln-sky text-pln-blue font-semibold text-sm"
              >
                Filter
              </button>
            </div>

            <button
              onClick={handleMarkAlphaToday}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold hover:bg-rose-100"
            >
              <UserX className="w-4 h-4" />
              Tandai Alpha Hari Ini
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Nama</th>
                    <th className="px-5 py-3">Tanggal</th>
                    <th className="px-5 py-3">Masuk</th>
                    <th className="px-5 py-3">Pulang</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Keterangan & Waktu Izin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                        Tidak ada data absensi.
                      </td>
                    </tr>
                  ) : (
                    attendance.map((a) => (
                      <tr key={a.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{a.full_name}</div>
                          <div className="text-xs text-slate-500">{a.university}</div>
                        </td>
                        <td className="px-5 py-3.5 font-medium">{a.date}</td>
                        <td className="px-5 py-3.5 tabular-nums">{a.check_in_time || "-"}</td>
                        <td className="px-5 py-3.5 tabular-nums">{a.check_out_time || "-"}</td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={a.status} />
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          <div>{a.notes || "-"}</div>
                          {a.leave_submitted_at && (
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Diajukan: {a.leave_submitted_at}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ACTIVITY LOGS */}
      {tab === "logs" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Riwayat Aktivitas & Perubahan Data
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div key={log.id} className="px-6 py-3.5 flex items-start justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-800">{log.description}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    Oleh: <strong>{log.actor_name}</strong> • {log.action}
                  </div>
                </div>
                <div className="text-xs text-slate-400 shrink-0 tabular-nums">
                  {log.created_at}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
