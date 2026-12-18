import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin, toIsoDate } from "@/lib/auth";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim();
  const startDate = searchParams.get("start_date");
  const endDate = searchParams.get("end_date");
  const statusFilter = searchParams.get("status_filter");
  const userId = searchParams.get("user_id");

  const conditions = [];
  const params = [];

  if (q) {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(
      `(p.full_name ILIKE $${idx} OR p.nim_npm ILIKE $${idx} OR p.university ILIKE $${idx})`
    );
  }
  if (startDate) {
    params.push(startDate);
    conditions.push(`a.date >= $${params.length}`);
  }
  if (endDate) {
    params.push(endDate);
    conditions.push(`a.date <= $${params.length}`);
  }
  if (statusFilter && statusFilter !== "all") {
    params.push(statusFilter);
    conditions.push(`a.status = $${params.length}`);
  }
  if (userId) {
    params.push(Number(userId));
    conditions.push(`a.user_id = $${params.length}`);
  }

  const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await query(
    `SELECT a.*, p.full_name, p.nim_npm, p.university,
            (SELECT lr.created_at FROM leave_requests lr
             WHERE lr.user_id = a.user_id AND lr.leave_date = a.date
             ORDER BY lr.created_at DESC LIMIT 1) AS leave_submitted_at
     FROM attendance a
     JOIN users u ON u.id = a.user_id
     JOIN intern_profiles p ON p.user_id = u.id
     ${whereSql}
     ORDER BY a.date DESC, a.updated_at DESC`,
    params
  );

  return NextResponse.json(
    res.rows.map((r) => ({
      id: r.id,
      user_id: r.user_id,
      full_name: r.full_name,
      nim_npm: r.nim_npm,
      university: r.university,
      date: toIsoDate(r.date),
      check_in_time: r.check_in_time,
      check_out_time: r.check_out_time,
      status: r.status,
      notes: r.notes,
      leave_submitted_at: r.leave_submitted_at
        ? new Date(r.leave_submitted_at).toISOString().slice(0, 16).replace("T", " ")
        : null,
      updated_at: r.updated_at,
    }))
  );
}
