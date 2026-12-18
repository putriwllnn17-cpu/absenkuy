"use client";

import React from "react";

const BADGE_STYLES = {
  Hadir: "bg-emerald-50/80 text-emerald-700 ring-emerald-200/80",
  Izin: "bg-sky-50/80 text-sky-700 ring-sky-200/80",
  Sakit: "bg-amber-50/80 text-amber-700 ring-amber-200/80",
  Alpha: "bg-rose-50/80 text-rose-700 ring-rose-200/80",
  "Belum Absen": "bg-slate-100/80 text-slate-600 ring-slate-200/80",
  active: "bg-emerald-50/80 text-emerald-700 ring-emerald-200/80",
  approved: "bg-emerald-50/80 text-emerald-700 ring-emerald-200/80",
  pending: "bg-amber-50/80 text-amber-700 ring-amber-200/80",
  rejected: "bg-rose-50/80 text-rose-700 ring-rose-200/80",
  inactive: "bg-slate-100/80 text-slate-600 ring-slate-200/80",
};

const DOT_STYLES = {
  Hadir: "bg-emerald-500",
  Izin: "bg-sky-500",
  Sakit: "bg-amber-500",
  Alpha: "bg-rose-500",
  "Belum Absen": "bg-slate-400",
  active: "bg-emerald-500",
  approved: "bg-emerald-500",
  pending: "bg-amber-500",
  rejected: "bg-rose-500",
  inactive: "bg-slate-400",
};

const LABELS = {
  active: "Aktif",
  approved: "Disetujui",
  pending: "Menunggu",
  rejected: "Ditolak",
  inactive: "Nonaktif",
};

export default function StatusBadge({ status }) {
  const cls = BADGE_STYLES[status] || "bg-slate-100/80 text-slate-700 ring-slate-200/80";
  const dot = DOT_STYLES[status] || "bg-slate-400";
  const label = LABELS[status] || status;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ring-1 ring-inset ${cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
