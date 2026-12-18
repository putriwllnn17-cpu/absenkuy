import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireActiveIntern, toIsoDate } from "@/lib/auth";

export async function GET(request) {
  const { user, error } = await requireActiveIntern(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month");
  const year = searchParams.get("year");

  const conditions = ["user_id = $1"];
  const params = [user.id];

  if (month) {
    params.push(Number(month));
    conditions.push(`EXTRACT(MONTH FROM date) = $${params.length}`);
  }
  if (year) {
    params.push(Number(year));
    conditions.push(`EXTRACT(YEAR FROM date) = $${params.length}`);
  }

  const res = await query(
    `SELECT * FROM attendance WHERE ${conditions.join(" AND ")} ORDER BY date DESC`,
    params
  );

  return NextResponse.json(
    res.rows.map((r) => ({
      id: r.id,
      date: toIsoDate(r.date),
      check_in_time: r.check_in_time,
      check_out_time: r.check_out_time,
      status: r.status,
      notes: r.notes,
    }))
  );
}
