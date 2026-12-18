"use client";

import React from "react";
import {
  ClipboardList,
  Clock,
  FileSpreadsheet,
  LayoutDashboard,
  UserCheck,
  Users,
} from "lucide-react";
import SidebarShell from "@/components/SidebarShell";

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/approvals", label: "Persetujuan Akun", icon: UserCheck },
  { href: "/admin/interns", label: "Data Anak Magang", icon: Users },
  { href: "/admin/monitoring", label: "Monitoring & Izin", icon: ClipboardList },
  { href: "/admin/reports", label: "Rekap & Excel", icon: FileSpreadsheet },
  { href: "/admin/settings", label: "Jam Absensi", icon: Clock },
];

export default function AdminLayout({ children }) {
  return (
    <SidebarShell
      allowedRole="admin"
      roleLabel="Administrator"
      navItems={NAV_ITEMS}
    >
      {children}
    </SidebarShell>
  );
}
