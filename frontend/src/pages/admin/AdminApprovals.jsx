import React, { useEffect, useState } from "react";
import { Check, Eye, X } from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

export default function AdminApprovals() {
  const { showToast } = useToast();
  const [statusFilter, setStatusFilter] = useState("pending");
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/registrations", {
        params: { status_filter: statusFilter },
      });
      setList(res.data);
    } catch {
      showToast("Gagal memuat daftar pengajuan.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter]);

  const handleApprove = async (userId) => {
    try {
      const res = await api.post(`/admin/registrations/${userId}/review`, {
        action: "approve",
      });
      showToast(res.data.message, "success");
      setSelected(null);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal menyetujui akun.", "error");
    }
  };

  const handleRejectSubmit = async (e) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      const res = await api.post(`/admin/registrations/${rejectTarget.id}/review`, {
        action: "reject",
        rejection_reason: rejectReason,
      });
      showToast(res.data.message, "warning");
      setRejectTarget(null);
      setRejectReason("");
      setSelected(null);
      loadData();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal menolak akun.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Persetujuan Pendaftaran Akun
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verifikasi kelengkapan data diri anak magang sebelum mengaktifkan akun.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm font-medium"
        >
          <option value="pending">Menunggu Persetujuan</option>
          <option value="active">Disetujui / Aktif</option>
          <option value="rejected">Ditolak</option>
          <option value="all">Semua Status</option>
        </select>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Nama Lengkap</th>
                <th className="px-5 py-3">NIM / NPM</th>
                <th className="px-5 py-3">Universitas & Jurusan</th>
                <th className="px-5 py-3">Periode Magang</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Memuat data...
                  </td>
                </tr>
              ) : list.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Tidak ada pengajuan pendaftaran pada kategori ini.
                  </td>
                </tr>
              ) : (
                list.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{item.full_name}</div>
                      <div className="text-xs text-slate-500">{item.email}</div>
                    </td>
                    <td className="px-5 py-3.5">{item.nim_npm}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium">{item.university}</div>
                      <div className="text-xs text-slate-500">{item.major}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      {item.start_date} s/d {item.end_date}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={item.account_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setSelected(item)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Periksa Data"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {item.account_status === "pending" && (
                          <>
                            <button
                              onClick={() => handleApprove(item.id)}
                              className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-50"
                              title="Setujui"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setRejectTarget(item)}
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                              title="Tolak"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Detail Pendaftar</h3>
              <button
                onClick={() => setSelected(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-xs text-slate-400">Nama Lengkap</div>
                <div className="font-semibold">{selected.full_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">NIM / NPM</div>
                <div className="font-semibold">{selected.nim_npm}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Universitas</div>
                <div>{selected.university}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Fakultas / Jurusan</div>
                <div>
                  {selected.faculty} / {selected.major}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">No. HP</div>
                <div>{selected.phone}</div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Email</div>
                <div>{selected.email}</div>
              </div>
              <div className="col-span-2">
                <div className="text-xs text-slate-400">Alamat</div>
                <div>{selected.address}</div>
              </div>
              <div className="col-span-2">
                <div className="text-xs text-slate-400">Periode Magang</div>
                <div className="font-semibold">
                  {selected.start_date} s/d {selected.end_date}
                </div>
              </div>
              {selected.rejection_reason && (
                <div className="col-span-2 p-3 rounded-xl bg-rose-50 text-rose-700 text-xs">
                  <strong>Alasan Penolakan:</strong> {selected.rejection_reason}
                </div>
              )}
            </div>
            {selected.account_status === "pending" && (
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  onClick={() => setRejectTarget(selected)}
                  className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-sm font-semibold hover:bg-rose-50"
                >
                  Tolak
                </button>
                <button
                  onClick={() => handleApprove(selected.id)}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                >
                  Setujui Akun
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">
              Tolak Pendaftaran {rejectTarget.full_name}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keterangan Penolakan *
              </label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Tuliskan alasan penolakan..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-rose-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason("");
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700"
              >
                Konfirmasi Tolak
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
