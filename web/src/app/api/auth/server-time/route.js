import { NextResponse } from "next/server";
import { getWibParts } from "@/lib/wib";

export async function GET() {
  const now = getWibParts();
  return NextResponse.json({
    iso: now.isoWib,
    date: now.dateStr,
    time: now.timeStr,
    timezone: "Asia/Jakarta (WIB)",
  });
}
