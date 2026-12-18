import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileWarning,
  HeartPulse,
  UserCheck,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [data, setData] = useState(null);
  const [chartMode, setChartMode] = useState("daily");
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    try {
      const res = await api.get("/admin/dashboard");
      setData(res.data);
    } catch {
      showToast("Gagal memuat data dashboard.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    const timer = setInterval(loadDashboard, 30000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-slate-400">
        Memuat dashboard monitoring...
      </div>
    );
  }
  if (!data) return null;

  const { cards, daily_chart, monthly_chart, recent_activity, server_time } = data;

  const statCards = [
    {
      label: "Total Anak Magang",
      value: cards.total_interns,
      sub: `${cards.active_period_interns} aktif periode ini`,
      icon: Users,
      accent: "bg-pln-sky text-pln-blue",
    },
    {
      label: "Hadir Hari Ini",
      value: cards.hadir_today,
      icon: CheckCircle2,
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Izin Hari Ini",
      value: cards.izin_today,
      icon: FileWarning,
      accent: "bg-sky-50 text-sky-600",
    },
    {
      label: "Sakit Hari Ini",
      value: cards.sakit_today,
      icon: HeartPulse,
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Belum Absen",
      value: cards.belum_absen_today,
      icon: AlertCircle,
      accent: "bg-rose-50 text-rose-600",
    },
    {
      label: "Menunggu Persetujuan",
      value: cards.pending_registrations,
      sub: `${cards.pending_leaves} pengajuan izin/sakit`,
      icon: UserCheck,
      accent: "bg-yellow-50 text-amber-700",
    },
  ];

  const chartData = chartMode === "daily" ? daily_chart : monthly_chart;
  const xKey = chartMode === "daily" ? "date" : "month";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Dashboard Monitoring
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ringkasan kehadiran anak magang PLN UP3 Tanjung Karang.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 bg-white px-3 py-1.5 rounded-xl border border-slate-200/80">
          <Clock className="w-3.5 h-3.5 text-pln-blue" />
          {server_time}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 flex items-start justify-between hover:border-slate-300/80 transition"
            >
              <div>
                <div className="text-xs font-medium text-slate-500">{c.label}</div>
                <div className="text-3xl font-bold text-slate-900 mt-1.5 tracking-tight tabular-nums">
                  {c.value}
                </div>
                {c.sub && (
                  <div className="text-[11px] text-slate-400 mt-1">{c.sub}</div>
                )}
              </div>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${c.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Chart Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Statistik Kehadiran
            </h3>
            <p className="text-xs text-slate-400">
              Perbandingan Hadir, Izin, Sakit, dan Alpha
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100/80 p-1">
            <button
              onClick={() => setChartMode("daily")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                chartMode === "daily"
                  ? "bg-white text-pln-blue shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Harian (14 Hari)
            </button>
            <button
              onClick={() => setChartMode("monthly")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                chartMode === "monthly"
                  ? "bg-white text-pln-blue shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              Bulanan (6 Bulan)
            </button>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 12px rgba(15, 23, 42, 0.06)",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Bar dataKey="Hadir" fill="#10b981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Izin" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Sakit" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Alpha" fill="#ef4444" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Recent Attendance Activity Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-sm font-bold text-slate-900">
            Aktivitas Absensi Terbaru
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-3">Nama Anak Magang</th>
                <th className="px-6 py-3">Universitas</th>
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-6 py-3">Masuk</th>
                <th className="px-6 py-3">Pulang</th>
                <th className="px-6 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent_activity.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400 text-xs">
                    Belum ada aktivitas absensi.
                  </td>
                </tr>
              ) : (
                recent_activity.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-3.5 font-semibold text-slate-800">
                      {item.full_name}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500">{item.university}</td>
                    <td className="px-6 py-3.5 text-slate-600">{item.date}</td>
                    <td className="px-6 py-3.5 tabular-nums text-slate-700">
                      {item.check_in_time || "-"}
                    </td>
                    <td className="px-6 py-3.5 tabular-nums text-slate-700">
                      {item.check_out_time || "-"}
                    </td>
                    <td className="px-6 py-3.5">
                      <StatusBadge status={item.status} />
                    </td>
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
