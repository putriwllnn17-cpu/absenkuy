import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { ensureDbInitialized } from "@/lib/initDb";

export async function GET() {
  try {
    await ensureDbInitialized();
    await query("SELECT 1");
    return NextResponse.json({
      status: "ok",
      database: "Neon PostgreSQL",
      service: "PLN UP3 Tanjung Karang Absensi Next.js API",
    });
  } catch (err) {
    return NextResponse.json(
      { status: "error", detail: err.message },
      { status: 500 }
    );
  }
}
