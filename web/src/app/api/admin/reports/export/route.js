import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { requireAdmin } from "@/lib/auth";
import { fetchReportRows, resolveReportRange } from "@/lib/reports";
import { getWibParts } from "@/lib/wib";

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

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Rekap Absensi");

  ws.mergeCells("A1:I1");
  ws.getCell("A1").value =
    "REKAPITULASI ABSENSI ANAK MAGANG - PT PLN (PERSERO) UP3 TANJUNG KARANG";
  ws.getCell("A1").font = { name: "Calibri", size: 13, bold: true, color: { argb: "FFFFFFFF" } };
  ws.getCell("A1").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF00549B" } };
  ws.getCell("A1").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(1).height = 28;

  const now = getWibParts();
  ws.mergeCells("A2:I2");
  ws.getCell("A2").value = `Periode: ${sDate} s/d ${eDate} | Dicetak: ${now.dateStr} ${now.hhmm} WIB`;
  ws.getCell("A2").font = { name: "Calibri", size: 10, italic: true, color: { argb: "FF1E293B" } };
  ws.getCell("A2").fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFD100" } };
  ws.getCell("A2").alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(2).height = 20;

  const headers = [
    "No",
    "Nama Anak Magang",
    "NIM / NPM",
    "Asal Universitas",
    "Tanggal",
    "Jam Masuk",
    "Jam Pulang",
    "Status Kehadiran",
    "Keterangan",
  ];

  const headerRow = ws.getRow(4);
  headerRow.height = 24;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0A66C2" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  rows.forEach((r, idx) => {
    const row = ws.getRow(5 + idx);
    const vals = [
      idx + 1,
      r.full_name,
      r.nim_npm,
      r.university,
      r.date,
      r.check_in_time,
      r.check_out_time,
      r.status,
      r.notes,
    ];
    vals.forEach((v, colIdx) => {
      const cell = row.getCell(colIdx + 1);
      cell.value = v;
      cell.alignment = {
        horizontal: [0, 4, 5, 6, 7].includes(colIdx) ? "center" : "left",
        vertical: "middle",
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFCBD5E1" } },
        left: { style: "thin", color: { argb: "FFCBD5E1" } },
        bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
        right: { style: "thin", color: { argb: "FFCBD5E1" } },
      };
    });
  });

  const widths = [6, 26, 16, 30, 14, 14, 14, 18, 32];
  widths.forEach((w, i) => {
    ws.getColumn(i + 1).width = w;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const filename = `Rekap_Absensi_PLN_UP3TK_${sDate}_${eDate}.xlsx`;

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
