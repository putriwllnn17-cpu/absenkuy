import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

export async function GET(request) {
  const { error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const limit = Math.min(200, Math.max(1, Number(searchParams.get("limit") || 50)));

  const res = await query(
    `SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT $1`,
    [limit]
  );

  return NextResponse.json(
    res.rows.map((l) => ({
      id: l.id,
      actor_name: l.actor_name,
      action: l.action,
      description: l.description,
      created_at: new Date(l.created_at)
        .toISOString()
        .slice(0, 19)
        .replace("T", " "),
    }))
  );
}
