"use client";

import React from "react";

const PLN_LOGO_URL =
  "https://tse2.mm.bing.net/th/id/OIP.z-oeBVTlM231hbfR3ARZFAHaHa?r=0&pid=Api&h=220&P=0";

export default function PlnLogo({ light = false, compact = false }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shadow-sm ring-1 ring-slate-200/80 overflow-hidden shrink-0">
        <img
          src={PLN_LOGO_URL}
          alt="Logo PLN"
          className="w-full h-full object-contain p-0.5"
        />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={`font-bold tracking-tight text-sm ${
              light ? "text-white" : "text-slate-900"
            }`}
          >
            PLN{" "}
            <span className={light ? "text-pln-yellow" : "text-pln-blue"}>
              UP3 Tanjung Karang
            </span>
          </div>
          <div
            className={`text-[11px] font-medium ${
              light ? "text-sky-200/80" : "text-slate-400"
            }`}
          >
            Absensi Magang
          </div>
        </div>
      )}
    </div>
  );
}
