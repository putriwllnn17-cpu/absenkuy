import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin, toIsoDate } from "@/lib/auth";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status_filter") || "all";

  const params = [];
  let whereSql = "";
  if (statusFilter && statusFilter !== "all") {
    params.push(statusFilter);
    whereSql = `WHERE lr.status = $1`;
  }

  const res = await query(
    `SELECT lr.*, p.full_name, p.nim_npm, p.university
     FROM leave_requests lr
     JOIN users u ON u.id = lr.user_id
     JOIN intern_profiles p ON p.user_id = u.id
     ${whereSql}
     ORDER BY lr.created_at DESC`,
    params
  );

  return NextResponse.json(
    res.rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      full_name: r.full_name,
      nim_npm: r.nim_npm,
      university: r.university,
      leave_type: r.leave_type,
      leave_date: toIsoDate(r.leave_date),
      reason: r.reason,
      attachment_url: r.attachment_url,
      status: r.status,
      admin_notes: r.admin_notes,
      created_at: r.created_at,
      reviewed_at: r.reviewed_at,
    }))
  );
}
