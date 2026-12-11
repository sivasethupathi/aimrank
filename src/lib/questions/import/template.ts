import ExcelJS from "exceljs";
import { TEMPLATE_COLUMNS } from "./columns";

/** Builds the downloadable upload template: a Questions sheet with one example row, and an Instructions sheet. */
export async function buildTemplate(examples: { exam: string; subject: string; topic: string }[] = []): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "PublicExam";
  const sheet = wb.addWorksheet("Questions", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = TEMPLATE_COLUMNS.map((c) => ({
    header: c.label,
    key: c.key,
    width: c.key === "question" || c.key === "explanation" ? 60 : c.key.startsWith("option") ? 24 : 18,
  }));
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EEF9" } };
  const example = Object.fromEntries(TEMPLATE_COLUMNS.map((c) => [c.key, c.example]));
  if (examples[0]) Object.assign(example, examples[0]);
  sheet.addRow(example);
  sheet.getColumn("question").alignment = { wrapText: true, vertical: "top" };

  const help = wb.addWorksheet("Instructions");
  help.columns = [
    { header: "Column", key: "col", width: 20 },
    { header: "What to enter", key: "help", width: 100 },
  ];
  help.getRow(1).font = { bold: true };
  for (const c of TEMPLATE_COLUMNS) help.addRow({ col: c.label, help: c.help });
  help.addRow({});
  help.addRow({ col: "Notes", help: "One question per row. Delete the example row before uploading. Required: exam, subject, topic, question_type, question, answer." });
  help.addRow({ col: "", help: "Nothing goes live on upload: questions are saved as drafts, reviewed, approved and then released on the date you schedule." });

  return Buffer.from(await wb.xlsx.writeBuffer());
}
