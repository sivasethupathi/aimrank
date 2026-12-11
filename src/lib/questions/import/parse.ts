import ExcelJS from "exceljs";
import { normaliseHeader, REQUIRED_HEADERS, TEMPLATE_COLUMNS, type ColumnKey, type RawRow } from "./columns";

export const MAX_ROWS = 5000;
const KNOWN = new Set<string>(TEMPLATE_COLUMNS.map((c) => c.key));

function cellText(cell: ExcelJS.Cell): string {
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "object" && "richText" in v) return v.richText.map((r) => r.text).join("");
  if (typeof v === "object" && "result" in v) return v.result === undefined || v.result === null ? "" : String(v.result);
  if (typeof v === "object" && "text" in v) return String(v.text); // hyperlink
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  return String(v);
}

export type ParsedSheet =
  | { ok: true; rows: { rowNumber: number; raw: RawRow }[]; unknownHeaders: string[] }
  | { ok: false; error: string };

/** Reads the "Questions" sheet (or the first sheet) of an .xlsx file. */
export async function parseQuestionWorkbook(buffer: ArrayBuffer): Promise<ParsedSheet> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    return { ok: false, error: "This file could not be read. Please upload an .xlsx file saved from Excel or Google Sheets." };
  }
  const sheet = wb.getWorksheet("Questions") ?? wb.worksheets[0];
  if (!sheet) return { ok: false, error: "The file has no sheets." };

  const header = sheet.getRow(1);
  const colMap = new Map<number, ColumnKey>();
  const unknownHeaders: string[] = [];
  header.eachCell((cell, col) => {
    const h = normaliseHeader(cellText(cell));
    if (!h) return;
    if (KNOWN.has(h)) colMap.set(col, h as ColumnKey);
    else unknownHeaders.push(cellText(cell));
  });
  const present = new Set(colMap.values());
  const missing = REQUIRED_HEADERS.filter((h) => !present.has(h));
  if (missing.length) {
    return { ok: false, error: `Missing column(s): ${missing.join(", ")}. Please start from the downloaded template.` };
  }

  const rows: { rowNumber: number; raw: RawRow }[] = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const raw: RawRow = {};
    let any = false;
    for (const [col, key] of colMap) {
      const text = cellText(row.getCell(col)).trim();
      if (text) {
        raw[key] = text;
        any = true;
      }
    }
    if (!any) continue;
    rows.push({ rowNumber: r, raw });
    if (rows.length > MAX_ROWS) {
      return { ok: false, error: `The file has more than ${MAX_ROWS} questions. Please split it into smaller batches.` };
    }
  }
  if (!rows.length) return { ok: false, error: "No questions found below the header row." };
  return { ok: true, rows, unknownHeaders };
}
