import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { parseQuestionWorkbook } from "./parse";
import { buildTemplate } from "./template";

async function toArrayBuffer(buf: Buffer) {
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
}

describe("parseQuestionWorkbook", () => {
  it("reads the generated template back", async () => {
    const res = await parseQuestionWorkbook(await toArrayBuffer(await buildTemplate()));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rows).toHaveLength(1);
      expect(res.rows[0].rowNumber).toBe(2);
      expect(res.rows[0].raw.answer).toBe("C");
    }
  });

  it("matches headers loosely and skips empty rows", async () => {
    const wb = new ExcelJS.Workbook();
    const s = wb.addWorksheet("Sheet1");
    s.addRow(["Exam", "Subject", "Topic", "Question Type", "Question", "Answer", "Extra"]);
    s.addRow(["X", "S", "T", "single", "Q?", "A"]);
    s.addRow([]);
    s.addRow(["X", "S", "T", "single", "Q2?", "B"]);
    const res = await parseQuestionWorkbook(await toArrayBuffer(Buffer.from(await wb.xlsx.writeBuffer())));
    expect(res.ok && res.rows.map((r) => r.rowNumber)).toEqual([2, 4]);
    expect(res.ok && res.unknownHeaders).toEqual(["Extra"]);
  });

  it("explains missing columns", async () => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet("Questions").addRow(["exam", "question"]);
    const res = await parseQuestionWorkbook(await toArrayBuffer(Buffer.from(await wb.xlsx.writeBuffer())));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toMatch(/Missing column\(s\): subject, topic, question_type, answer/);
  });

  it("rejects non-xlsx content", async () => {
    const res = await parseQuestionWorkbook(new TextEncoder().encode("hello").buffer as ArrayBuffer);
    expect(res.ok).toBe(false);
  });
});
