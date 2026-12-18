import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin, toIsoDate } from "@/lib/auth";
import { getWibParts } from "@/lib/wib";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status_filter") || "pending";
  const today = getWibParts().dateStr;

  const params = [];
  let whereExtra = "";
  if (statusFilter && statusFilter !== "all") {
    params.push(statusFilter);
    whereExtra = `AND u.account_status = $1`;
  }

  const res = await query(
    `SELECT u.id, u.username, u.email, u.role, u.account_status, u.rejection_reason, u.created_at,
            p.full_name, p.nim_npm, p.university, p.faculty, p.major, p.phone, p.address,
            p.start_date, p.end_date, p.photo_url
     FROM users u
     JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.role = 'intern' ${whereExtra}
     ORDER BY u.created_at DESC`,
    params
  );

  return NextResponse.json(
    res.rows.map((r) => {
      const start = toIsoDate(r.start_date);
      const end = toIsoDate(r.end_date);
      return {
        ...r,
        start_date: start,
        end_date: end,
        is_period_active:
          r.account_status === "active" && start <= today && today <= end,
      };
    })
  );
}
