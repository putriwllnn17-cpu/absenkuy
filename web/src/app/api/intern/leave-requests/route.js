import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { logActivity, requireActiveIntern, toIsoDate } from "@/lib/auth";
import { saveUploadedFile } from "@/lib/upload";

export async function GET(request) {
  const { user, error } = await requireActiveIntern(request);
  if (error) return error;

  const res = await query(
    `SELECT * FROM leave_requests WHERE user_id = $1 ORDER BY created_at DESC`,
    [user.id]
  );

  return NextResponse.json(
    res.rows.map((r) => ({
      id: r.id,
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

export async function POST(request) {
  const { user, error } = await requireActiveIntern(request);
  if (error) return error;

  const formData = await request.formData();
  const leaveType = String(formData.get("leave_type") || "");
  const leaveDate = String(formData.get("leave_date") || "");
  const reason = String(formData.get("reason") || "").trim();
  const attachment = formData.get("attachment");

  if (!["Izin", "Sakit"].includes(leaveType)) {
    return NextResponse.json(
      { detail: "Jenis pengajuan harus 'Izin' atau 'Sakit'." },
      { status: 400 }
    );
  }
  if (!reason) {
    return NextResponse.json(
      { detail: "Alasan atau keterangan wajib diisi." },
      { status: 400 }
    );
  }

  const startDate = toIsoDate(user.start_date);
  const endDate = toIsoDate(user.end_date);
  if (!leaveDate || leaveDate < startDate || leaveDate > endDate) {
    return NextResponse.json(
      { detail: "Tanggal pengajuan berada di luar periode magang Anda." },
      { status: 400 }
    );
  }

  const existingAtt = await query(
    "SELECT status FROM attendance WHERE user_id = $1 AND date = $2",
    [user.id, leaveDate]
  );
  if (existingAtt.rowCount > 0 && existingAtt.rows[0].status === "Hadir") {
    return NextResponse.json(
      { detail: "Anda sudah tercatat Hadir pada tanggal tersebut." },
      { status: 400 }
    );
  }

  const existingReq = await query(
    `SELECT id FROM leave_requests
     WHERE user_id = $1 AND leave_date = $2 AND status IN ('pending', 'approved')`,
    [user.id, leaveDate]
  );
  if (existingReq.rowCount > 0) {
    return NextResponse.json(
      { detail: "Sudah ada pengajuan izin/sakit pada tanggal tersebut." },
      { status: 400 }
    );
  }

  let attachmentUrl = null;
  if (attachment && typeof attachment !== "string" && attachment.name) {
    try {
      attachmentUrl = await saveUploadedFile(attachment, "attachments", [
        ".jpg",
        ".jpeg",
        ".png",
        ".pdf",
        ".webp",
      ]);
    } catch (uploadErr) {
      return NextResponse.json({ detail: uploadErr.message }, { status: 400 });
    }
  }

  const ins = await query(
    `INSERT INTO leave_requests (user_id, leave_type, leave_date, reason, attachment_url, status)
     VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING id`,
    [user.id, leaveType, leaveDate, reason, attachmentUrl]
  );

  await logActivity({
    actorId: user.id,
    actorName: user.full_name,
    action: "SUBMIT_LEAVE",
    targetType: "leave_request",
    targetId: ins.rows[0].id,
    description: `${user.full_name} mengajukan ${leaveType} untuk tanggal ${leaveDate}.`,
  });

  return NextResponse.json(
    {
      message: "Pengajuan berhasil dikirim dan menunggu persetujuan admin.",
      id: ins.rows[0].id,
    },
    { status: 201 }
  );
}
