import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireAdmin } from "@/lib/auth";
import { getWibParts } from "@/lib/wib";

export async function POST(request) {
  const { user: admin, error } = await requireAdmin(request);
  if (error) return error;

  const { searchParams } = new URL(request.url);
  const targetDate = searchParams.get("target_date") || getWibParts().dateStr;

  const insRes = await query(
    `INSERT INTO attendance (user_id, date, status, notes)
     SELECT u.id, $1::date, 'Alpha', 'Tidak hadir tanpa keterangan'
     FROM users u
     JOIN intern_profiles p ON p.user_id = u.id
     WHERE u.role = 'intern'
       AND u.account_status = 'active'
       AND p.start_date <= $1::date
       AND p.end_date >= $1::date
       AND NOT EXISTS (
         SELECT 1 FROM attendance a WHERE a.user_id = u.id AND a.date = $1::date
       )
     RETURNING id`,
    [targetDate]
  );

  const count = insRes.rowCount;
  await logActivity({
    actorId: admin.id,
    actorName: "Admin PLN UP3",
    action: "MARK_ALPHA",
    targetType: "attendance",
    description: `Admin menandai ${count} anak magang sebagai Alpha pada tanggal ${targetDate}.`,
  });

  return NextResponse.json({
    message: `${count} anak magang ditandai Alpha untuk tanggal ${targetDate}.`,
    count,
  });
}
