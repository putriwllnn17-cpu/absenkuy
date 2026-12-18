import React, { useEffect, useState } from "react";
import { Edit3, Eye, Plus, Search, Trash2, X } from "lucide-react";
import api from "../../api/client";
import { useToast } from "../../context/ToastContext";
import StatusBadge from "../../components/StatusBadge";

const EMPTY_FORM = {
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
  account_status: "active",
};

export default function AdminInterns() {
  const { showToast } = useToast();
  const [interns, setInterns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [universityFilter, setUniversityFilter] = useState("");
  const [majorFilter, setMajorFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState("");

  const [modalMode, setModalMode] = useState(null); // null | "add" | "edit" | "detail"
  const [selectedId, setSelectedId] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [photo, setPhoto] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadInterns = async () => {
    setLoading(true);
    try {
      const params = {};
      if (q) params.q = q;
      if (universityFilter) params.university = universityFilter;
      if (majorFilter) params.major = majorFilter;
      if (periodFilter) params.period_status = periodFilter;
      const res = await api.get("/admin/interns", { params });
      setInterns(res.data);
    } catch {
      showToast("Gagal memuat data anak magang.", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInterns();
  }, [periodFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadInterns();
  };

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setPhoto(null);
    setSelectedId(null);
    setModalMode("add");
  };

  const openEditModal = (item) => {
    setSelectedId(item.id);
    setForm({
      username: item.username,
      email: item.email,
      password: "",
      full_name: item.full_name,
      nim_npm: item.nim_npm,
      university: item.university,
      faculty: item.faculty,
      major: item.major,
      phone: item.phone,
      address: item.address,
      start_date: item.start_date,
      end_date: item.end_date,
      account_status: item.account_status,
    });
    setModalMode("edit");
  };

  const openDetailModal = async (id) => {
    try {
      const res = await api.get(`/admin/interns/${id}`);
      setDetailData(res.data);
      setModalMode("detail");
    } catch {
      showToast("Gagal memuat detail anak magang.", "error");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === "add") {
        const fd = new FormData();
        Object.entries(form).forEach(([k, v]) => fd.append(k, v));
        if (photo) fd.append("photo", photo);
        await api.post("/admin/interns", fd, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showToast("Anak magang berhasil ditambahkan.", "success");
      } else {
        const payload = { ...form };
        if (!payload.password) delete payload.password;
        await api.put(`/admin/interns/${selectedId}`, payload);
        showToast("Data anak magang berhasil diperbarui.", "success");
      }
      setModalMode(null);
      loadInterns();
    } catch (err) {
      showToast(err.response?.data?.detail || "Gagal menyimpan data.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus akun ${item.full_name}? Semua data absensi terkait akan ikut terhapus.`)) {
      return;
    }
    try {
      const res = await api.delete(`/admin/interns/${item.id}`);
      showToast(res.data.message, "success");
      loadInterns();
    } catch {
      showToast("Gagal menghapus akun.", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">
            Manajemen Data Anak Magang
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kelola profil, status akun, dan periode magang peserta.
          </p>
        </div>
        <button
          onClick={openAddModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-pln-blue hover:bg-pln-blue-dark text-white text-sm font-semibold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Tambah Anak Magang
        </button>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleSearchSubmit}
        className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
      >
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, NIM/NPM, atau email..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
          />
        </div>
        <input
          value={universityFilter}
          onChange={(e) => setUniversityFilter(e.target.value)}
          placeholder="Filter universitas..."
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
        />
        <input
          value={majorFilter}
          onChange={(e) => setMajorFilter(e.target.value)}
          placeholder="Filter jurusan..."
          className="px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-pln-blue/30"
        />
        <div className="flex gap-2">
          <select
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
          >
            <option value="">Semua Periode</option>
            <option value="active">Periode Aktif</option>
            <option value="upcoming">Belum Mulai</option>
            <option value="expired">Sudah Berakhir</option>
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-pln-sky text-pln-blue font-semibold text-sm hover:bg-sky-100"
          >
            Cari
          </button>
        </div>
      </form>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Nama & NIM</th>
                <th className="px-5 py-3">Universitas & Jurusan</th>
                <th className="px-5 py-3">Kontak</th>
                <th className="px-5 py-3">Periode Magang</th>
                <th className="px-5 py-3">Status Akun</th>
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
              ) : interns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                    Data anak magang tidak ditemukan.
                  </td>
                </tr>
              ) : (
                interns.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-slate-900">{item.full_name}</div>
                      <div className="text-xs text-slate-500">NIM: {item.nim_npm}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-800">{item.university}</div>
                      <div className="text-xs text-slate-500">{item.major}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div>{item.phone}</div>
                      <div className="text-slate-500">{item.email}</div>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <div>{item.start_date} s/d</div>
                      <div className="font-semibold">{item.end_date}</div>
                      {!item.is_period_active && item.account_status === "active" && (
                        <span className="text-[11px] text-rose-600 font-semibold">
                          (Di luar periode)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={item.account_status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => openDetailModal(item.id)}
                          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
                          title="Detail"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(item)}
                          className="p-2 rounded-lg text-pln-blue hover:bg-pln-sky"
                          title="Edit Data & Periode"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(item)}
                          className="p-2 rounded-lg text-rose-600 hover:bg-rose-50"
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {(modalMode === "add" || modalMode === "edit") && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-4 my-8"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {modalMode === "add"
                  ? "Tambah Anak Magang Baru"
                  : "Edit Data & Periode Magang"}
              </h3>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username *
                </label>
                <input
                  required
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password {modalMode === "add" ? "*" : "(Kosongkan jika tetap)"}
                </label>
                <input
                  type="password"
                  required={modalMode === "add"}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Akun
                </label>
                <select
                  value={form.account_status}
                  onChange={(e) => setForm({ ...form, account_status: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                >
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                  <option value="pending">Menunggu</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  NIM / NPM *
                </label>
                <input
                  required
                  value={form.nim_npm}
                  onChange={(e) => setForm({ ...form, nim_npm: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Asal Universitas *
                </label>
                <input
                  required
                  value={form.university}
                  onChange={(e) => setForm({ ...form, university: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fakultas *
                </label>
                <input
                  required
                  value={form.faculty}
                  onChange={(e) => setForm({ ...form, faculty: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Program Studi / Jurusan *
                </label>
                <input
                  required
                  value={form.major}
                  onChange={(e) => setForm({ ...form, major: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor HP *
                </label>
                <input
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Mulai Magang *
                </label>
                <input
                  type="date"
                  required
                  value={form.start_date}
                  onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Selesai Magang *
                </label>
                <input
                  type="date"
                  required
                  value={form.end_date}
                  onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat *
                </label>
                <input
                  required
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              {modalMode === "add" && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Foto Profil (Opsional)
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setPhoto(e.target.files?.[0] || null)}
                    className="text-xs"
                  />
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-pln-blue text-white text-sm font-semibold hover:bg-pln-blue-dark disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail Modal */}
      {modalMode === "detail" && detailData && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Profil & Riwayat {detailData.intern.full_name}
              </h3>
              <button
                onClick={() => setModalMode(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700">
                <div className="text-xs">Hadir</div>
                <div className="text-xl font-extrabold">{detailData.summary.Hadir}</div>
              </div>
              <div className="p-3 rounded-xl bg-sky-50 text-sky-700">
                <div className="text-xs">Izin</div>
                <div className="text-xl font-extrabold">{detailData.summary.Izin}</div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 text-amber-700">
                <div className="text-xs">Sakit</div>
                <div className="text-xl font-extrabold">{detailData.summary.Sakit}</div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700">
                <div className="text-xs">Alpha</div>
                <div className="text-xl font-extrabold">{detailData.summary.Alpha}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-slate-400 block">Universitas</span>
                <span className="font-medium">{detailData.intern.university}</span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Fakultas / Prodi</span>
                <span>
                  {detailData.intern.faculty} / {detailData.intern.major}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Periode Magang</span>
                <span className="font-semibold">
                  {detailData.intern.start_date} s/d {detailData.intern.end_date}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-400 block">Kontak</span>
                <span>
                  {detailData.intern.phone} ({detailData.intern.email})
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
