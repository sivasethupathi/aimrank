import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/roles";
import { db } from "@/lib/db";
import { TEMPLATE_COLUMNS, type RawRow } from "@/lib/questions/import/columns";

/** Downloads only the rows that failed, with an "errors" column, ready to fix and re-upload. */
export async function GET(_req: Request, ctx: RouteContext<"/api/admin/imports/[id]/errors">) {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.roles.map((r) => r.role), "questions.import")) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }
  const { id } = await ctx.params;
  const batch = await db.importBatch.findUnique({ where: { id }, include: { rows: { where: { action: "ERROR" }, orderBy: { rowNumber: "asc" } } } });
  if (!batch) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet("Questions", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "errors (delete this column before re-uploading, or leave it; it is ignored)", key: "__errors", width: 60 },
    ...TEMPLATE_COLUMNS.map((c) => ({ header: c.label, key: c.key, width: c.key === "question" ? 60 : 18 })),
  ];
  sheet.getRow(1).font = { bold: true };
  for (const r of batch.rows) {
    const raw = (r.data as { raw: RawRow }).raw;
    sheet.addRow({ __errors: ((r.errors as string[]) ?? []).join(" • "), ...raw });
  }
  sheet.getColumn("__errors").font = { color: { argb: "FFB91C1C" } };
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${batch.name.replace(/[^\w.-]+/g, "_")}-rows-to-fix.xlsx"`,
    },
  });
}
