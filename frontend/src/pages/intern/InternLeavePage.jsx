import React, { useEffect, useState } from "react";
import { FileUp, Send } from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

export default function InternLeavePage() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [leaveType, setLeaveType] = useState("Izin");
  const [leaveDate, setLeaveDate] = useState("");
  const [reason, setReason] = useState("");
  const [attachment, setAttachment] = useState(null);

  const loadRequests = async () => {
    try {
      const res = await api.get("/intern/leave-requests");
      setRequests(res.data);
    } catch (err) {
      showToast("Gagal memuat riwayat pengajuan.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("leave_type", leaveType);
      fd.append("leave_date", leaveDate);
      fd.append("reason", reason);
      if (attachment) fd.append("attachment", attachment);

      const res = await api.post("/intern/leave-requests", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showToast(res.data.message, "success");
      setLeaveDate("");
      setReason("");
      setAttachment(null);
      await loadRequests();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal mengirim pengajuan.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Form Pengajuan */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 h-fit">
        <h2 className="text-lg font-bold text-slate-900 mb-1">Pengajuan Izin / Sakit</h2>
        <p className="text-xs text-slate-500 mb-5">
          Pengajuan akan diperiksa dan disetujui oleh Admin PLN UP3 Tanjung Karang.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Jenis Pengajuan *
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
            >
              <option value="Izin">Izin</option>
              <option value="Sakit">Sakit</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tanggal Tidak Hadir *
            </label>
            <input
              type="date"
              required
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan / Keterangan *
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan alasan izin atau keterangan sakit..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Bukti Pendukung (Opsional: JPG/PNG/PDF)
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 hover:border-pln-blue cursor-pointer text-xs text-slate-600 bg-slate-50">
              <FileUp className="w-4 h-4 text-pln-blue shrink-0" />
              <span className="truncate">
                {attachment ? attachment.name : "Unggah surat dokter / bukti"}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.pdf,.webp"
                className="hidden"
                onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-pln-blue hover:bg-pln-blue-dark text-white font-semibold text-sm transition disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            {submitting ? "Mengirim..." : "Kirim Pengajuan"}
          </button>
        </form>
      </div>

      {/* Riwayat Pengajuan */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Riwayat Pengajuan Saya</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Tanggal</th>
                <th className="px-5 py-3">Jenis</th>
                <th className="px-5 py-3">Alasan</th>
                <th className="px-5 py-3">Bukti</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Catatan Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Memuat data...
                  </td>
                </tr>
              ) : requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Belum ada pengajuan izin atau sakit.
                  </td>
                </tr>
              ) : (
                requests.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium">{r.leave_date}</td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={r.leave_type} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-600 max-w-xs">{r.reason}</td>
                    <td className="px-5 py-3.5">
                      {r.attachment_url ? (
                        <a
                          href={r.attachment_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-pln-blue hover:underline"
                        >
                          Lihat File
                        </a>
                      ) : (
                        <span className="text-slate-400 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {r.admin_notes || "-"}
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
