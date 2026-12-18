import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { fetchReportRows, resolveReportRange } from "@/lib/reports";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const { sDate, eDate } = resolveReportRange({
    reportType: searchParams.get("report_type") || "monthly",
    targetDate: searchParams.get("target_date"),
    month: searchParams.get("month"),
    year: searchParams.get("year"),
    startDate: searchParams.get("start_date"),
    endDate: searchParams.get("end_date"),
  });

  const rows = await fetchReportRows(
    sDate,
    eDate,
    searchParams.get("user_id")
  );

  const summary = { Hadir: 0, Izin: 0, Sakit: 0, Alpha: 0 };
  for (const r of rows) {
    if (summary[r.status] !== undefined) summary[r.status] += 1;
  }

  return NextResponse.json({
    start_date: sDate,
    end_date: eDate,
    total_records: rows.length,
    summary,
    rows,
  });
}
