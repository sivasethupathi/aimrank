import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { Badge, btn, Card, Flash, PageHeader } from "@/components/ui";
import { UploadForm } from "./upload-form";

export const metadata = { title: "Excel uploads" };

const STEPS = [
  ["Download the template", "Fill one question per row. The Instructions sheet explains every column."],
  ["Upload and check", "Every row is checked: missing answers, unknown exams or topics, duplicates. Nothing is saved yet."],
  ["Import", "Valid rows become draft questions and go to the review queue."],
  ["Review", "A reviewer approves or rejects each question."],
  ["Schedule", "Choose when the batch goes live. Approved questions appear for candidates at that time."],
];

export default async function ImportsPage({ searchParams }: PageProps<"/admin/imports">) {
  await requirePermission("questions.import");
  const sp = await searchParams;
  const batches = await db.importBatch.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { uploadedBy: { select: { name: true, email: true } }, _count: { select: { questions: true } } },
  });
  return (
    <>
      <PageHeader title="Excel uploads" description="Add or update questions in batches. Re-upload a row with its question_code to update that question; the old version is kept." actions={<a href="/api/admin/template" className={btn.secondary}>Download template</a>} />
      <Flash ok={sp.ok} error={sp.error} />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card><UploadForm /></Card>
        <Card>
          <h2 className="mb-3 font-semibold">How it works</h2>
          <ol className="space-y-2 text-sm">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">{i + 1}</span>
                <span><span className="font-medium">{t}.</span> <span className="text-slate-600">{d}</span></span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
      <h2 className="mb-3 mt-8 font-semibold">Batches</h2>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-4 py-2">Batch</th><th>Status</th><th className="text-right">Rows</th><th className="text-right">Errors</th><th>Release</th><th>Uploaded</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {batches.length === 0 && <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No uploads yet.</td></tr>}
            {batches.map((b) => (
              <tr key={b.id}>
                <td className="px-4 py-2"><Link href={`/admin/imports/${b.id}`} className="font-medium text-indigo-700">{b.name}</Link><div className="text-xs text-slate-500">{b.fileName}</div></td>
                <td>{b.status === "VALIDATED" ? <Badge tone="amber">Checked, not imported</Badge> : b.status === "IMPORTED" ? <Badge tone="green">Imported</Badge> : <Badge>Discarded</Badge>}</td>
                <td className="text-right">{b.totalRows}</td>
                <td className="text-right">{b.errorRows > 0 ? <span className="text-red-600">{b.errorRows}</span> : 0}</td>
                <td className="text-slate-600">{b.releaseAt ? formatDateTime(b.releaseAt) : "—"}</td>
                <td className="text-slate-600">{formatDateTime(b.createdAt)}<div className="text-xs">{b.uploadedBy.name || b.uploadedBy.email}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
