"use client";

import React from "react";
import { CalendarDays, FileText, LayoutDashboard } from "lucide-react";
import SidebarShell from "@/components/SidebarShell";

const NAV_ITEMS = [
  { href: "/intern", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/intern/leave", label: "Izin & Sakit", icon: FileText },
  { href: "/intern/history", label: "Riwayat Absensi", icon: CalendarDays },
];

export default function InternLayout({ children }) {
  return (
    <SidebarShell
      allowedRole="intern"
      roleLabel="Panel Anak Magang"
      navItems={NAV_ITEMS}
    >
      {children}
    </SidebarShell>
  );
}
