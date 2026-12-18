import React, { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  GraduationCap,
  LogIn,
  LogOut as LogOutIcon,
  User,
} from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

export default function InternDashboard() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [nowDisplay, setNowDisplay] = useState("");

  const fetchDashboard = async () => {
    try {
      const res = await api.get("/intern/dashboard");
      setData(res.data);
      const serverMs = new Date(res.data.server_time.iso).getTime();
      setClockOffsetMs(serverMs - Date.now());
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal memuat dashboard.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const d = new Date(Date.now() + clockOffsetMs);
      const hh = String(d.getHours()).padStart(2, "0");
      const mm = String(d.getMinutes()).padStart(2, "0");
      const ss = String(d.getSeconds()).padStart(2, "0");
      setNowDisplay(`${hh}:${mm}:${ss}`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, [clockOffsetMs]);

  const handleCheckIn = async () => {
    setActionLoading(true);
    try {
      const res = await api.post("/intern/attendance/check-in");
      showToast(res.data.message, "success");
      await fetchDashboard();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal melakukan absensi masuk.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOut = async () => {
    setActionLoading(true);
    try {
      const res = await api.post("/intern/attendance/check-out");
      showToast(res.data.message, "success");
      await fetchDashboard();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal melakukan absensi pulang.", "error");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-slate-400 text-sm">
        Memuat dashboard absensi...
      </div>
    );
  }

  if (!data) return null;

  const { profile, server_time, schedule, today_attendance, window_state, summary, recent_history } = data;

  return (
    <div className="space-y-6">
      {/* Top Profile + Clock Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col">
          <div className="h-1 bg-gradient-to-r from-pln-blue via-pln-blue-light to-pln-yellow" />
          <div className="p-6 flex flex-col sm:flex-row items-start sm:items-center gap-5 flex-1">
            <div className="w-16 h-16 rounded-2xl bg-pln-sky border border-sky-100 overflow-hidden flex items-center justify-center shrink-0">
              {profile.photo_url ? (
                <img
                  src={profile.photo_url}
                  alt={profile.full_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-8 h-8 text-pln-blue" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-pln-blue mb-0.5">
                Peserta Magang • PLN UP3 Tanjung Karang
              </div>
              <h1 className="text-xl font-bold text-slate-900 truncate">{profile.full_name}</h1>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5 text-pln-blue" />
                  {profile.university} — {profile.major}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-pln-blue" />
                  {profile.start_date} s/d {profile.end_date}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Real-time Server Clock Card */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Waktu Server
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-pln-sky text-pln-blue text-[11px] font-semibold">
              <Clock className="w-3 h-3" /> WIB
            </span>
          </div>
          <div className="my-2">
            <div className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {nowDisplay || server_time.time}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {server_time.date}
            </div>
          </div>
          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-400">Status Hari Ini</span>
            <StatusBadge status={today_attendance.status} />
          </div>
        </div>
      </div>

      {/* Main Attendance Action Buttons */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Absensi Harian</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masuk <span className="font-semibold text-slate-700">{schedule.check_in_start}–{schedule.check_in_end} WIB</span> •{" "}
              Pulang <span className="font-semibold text-slate-700">{schedule.check_out_start}–{schedule.check_out_end} WIB</span>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-200/80 p-5 bg-slate-50/50 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold text-slate-800">Absensi Masuk</span>
                <span className="text-xs font-medium text-pln-blue">
                  {schedule.check_in_start} – {schedule.check_in_end} WIB
                </span>
              </div>
              <p className="text-xs text-slate-500">{window_state.check_in_message}</p>
            </div>
            <button
              onClick={handleCheckIn}
              disabled={!window_state.can_check_in || actionLoading}
              className={`w-full py-3 px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition ${
                today_attendance.check_in_time
                  ? "bg-emerald-50 text-emerald-700 cursor-default ring-1 ring-emerald-200"
                  : window_state.can_check_in
                  ? "bg-pln-blue hover:bg-pln-blue-dark text-white cursor-pointer"
                  : "bg-slate-200/80 text-slate-400 cursor-not-allowed"
              }`}
            >
              {today_attendance.check_in_time ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Sudah Absen Masuk ({today_attendance.check_in_time})
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  HADIR / ABSEN MASUK
                </>
              )}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200/80 p-5 bg-slate-50/50 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-sm font-semibold text-slate-800">Absensi Pulang</span>
                <span className="text-xs font-medium text-pln-blue">
                  {schedule.check_out_start} – {schedule.check_out_end} WIB
                </span>
              </div>
              <p className="text-xs text-slate-500">{window_state.check_out_message}</p>
            </div>
            <button
              onClick={handleCheckOut}
              disabled={!window_state.can_check_out || actionLoading}
              className={`w-full py-3 px-5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 transition ${
                today_attendance.check_out_time
                  ? "bg-emerald-50 text-emerald-700 cursor-default ring-1 ring-emerald-200"
                  : window_state.can_check_out
                  ? "bg-pln-yellow hover:bg-pln-yellow-dark text-slate-900 cursor-pointer"
                  : "bg-slate-200/80 text-slate-400 cursor-not-allowed"
              }`}
            >
              {today_attendance.check_out_time ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Sudah Absen Pulang ({today_attendance.check_out_time})
                </>
              ) : (
                <>
                  <LogOutIcon className="w-4 h-4" />
                  ABSEN PULANG
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Attendance Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Hadir", val: summary.Hadir, color: "text-emerald-600" },
          { label: "Total Izin", val: summary.Izin, color: "text-sky-600" },
          { label: "Total Sakit", val: summary.Sakit, color: "text-amber-600" },
          { label: "Total Alpha", val: summary.Alpha, color: "text-rose-600" },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200/80 p-4"
          >
            <div className="text-xs font-medium text-slate-400">{card.label}</div>
            <div className={`text-2xl font-bold mt-1 tabular-nums ${card.color}`}>{card.val}</div>
          </div>
        ))}
      </div>

      {/* Recent Attendance Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">Riwayat Absensi Terbaru</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-6 py-3">Jam Masuk</th>
                <th className="px-6 py-3">Jam Pulang</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent_history.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400 text-xs">
                    Belum ada riwayat absensi.
                  </td>
                </tr>
              ) : (
                recent_history.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-3.5 font-medium text-slate-800">{row.date}</td>
                    <td className="px-6 py-3.5 tabular-nums text-slate-600">{row.check_in_time || "-"}</td>
                    <td className="px-6 py-3.5 tabular-nums text-slate-600">{row.check_out_time || "-"}</td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">{row.notes || "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
