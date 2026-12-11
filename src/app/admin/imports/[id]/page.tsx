import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission } from "@/lib/auth/roles";
import { formatDateTime, toIstInput } from "@/lib/format";
import { describeAnswer, type AnswerKey } from "@/lib/questions/answer";
import { displayStatus, DISPLAY_STATUS_LABELS, type DisplayStatus } from "@/lib/questions/status";
import type { NormalisedRow } from "@/lib/questions/import/validate";
import type { RawRow } from "@/lib/questions/import/columns";
import { Badge, btn, Card, Field, Flash, input, PageHeader, Stat } from "@/components/ui";
import { SubmitButton } from "@/components/admin/submit-button";
import { discard, importBatch, schedule } from "../actions";

const SHOW = 500;

export default async function BatchPage({ params, searchParams }: PageProps<"/admin/imports/[id]">) {
  const user = await requirePermission("questions.import");
  const canSchedule = hasPermission(userRoles(user), "questions.schedule");
  const { id } = await params;
  const sp = await searchParams;
  const filter = sp.filter === "errors" ? "errors" : sp.filter === "ok" ? "ok" : "all";
  const batch = await db.importBatch.findUnique({ where: { id }, include: { uploadedBy: { select: { name: true, email: true } } } });
  if (!batch) notFound();

  const rows = await db.importBatchRow.findMany({
    where: { batchId: id, ...(filter === "errors" ? { action: "ERROR" } : filter === "ok" ? { action: { not: "ERROR" } } : {}) },
    orderBy: { rowNumber: "asc" },
    take: SHOW,
    include: { question: { select: { code: true } } },
  });
  const warningsCount = await db.importBatchRow.count({ where: { batchId: id, warnings: { not: { equals: null } } } });

  let statusCounts: Partial<Record<DisplayStatus, number>> = {};
  if (batch.status === "IMPORTED") {
    const qs = await db.question.findMany({
      where: { batchId: id },
      select: { retiredAt: true, publishedVersionId: true, releaseAt: true, versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { status: true } } },
    });
    statusCounts = qs.reduce<Partial<Record<DisplayStatus, number>>>((acc, q) => {
      const s = displayStatus(q, q.versions[0].status);
      acc[s] = (acc[s] ?? 0) + 1;
      return acc;
    }, {});
  }

  const tab = (f: string, label: string) => (
    <Link href={`?filter=${f}`} className={`rounded-md px-3 py-1 text-sm ${filter === f ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</Link>
  );

  return (
    <>
      <PageHeader
        title={batch.name}
        description={<>File {batch.fileName} · uploaded {formatDateTime(batch.createdAt)} by {batch.uploadedBy.name || batch.uploadedBy.email}</>}
        actions={<Link href="/admin/imports" className={btn.secondary}>All uploads</Link>}
      />
      <Flash ok={sp.ok} error={sp.error} />

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Rows" value={batch.totalRows} />
        <Stat label="Ready" value={batch.validRows} />
        <Stat label="With errors" value={batch.errorRows} />
        <Stat label="With warnings" value={warningsCount} />
      </div>

      {batch.status === "VALIDATED" && (
        <Card className="mb-6 border-amber-200 bg-amber-50">
          <h2 className="font-semibold text-amber-900">Nothing has been added to the question bank yet</h2>
          <p className="mt-1 text-sm text-amber-900">
            {batch.errorRows > 0 ? (
              <>Rows with errors will be skipped. You can <a href={`/api/admin/imports/${batch.id}/errors`} className="underline">download just those rows</a>, fix them in Excel and upload them as a new batch.</>
            ) : (
              <>All rows passed the checks.</>
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {batch.validRows > 0 && (
              <form action={importBatch} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="id" value={batch.id} />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="submitForReview" defaultChecked className="accent-indigo-600" /> Send to the review queue straight away</label>
                <SubmitButton pendingText="Importing…">Import {batch.validRows} question{batch.validRows === 1 ? "" : "s"}</SubmitButton>
              </form>
            )}
            <form action={discard}>
              <input type="hidden" name="id" value={batch.id} />
              <SubmitButton variant="danger" confirm="Discard this upload? Nothing will be imported.">Discard</SubmitButton>
            </form>
          </div>
        </Card>
      )}

      {batch.status === "IMPORTED" && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-semibold">Where this batch is now</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {(Object.keys(DISPLAY_STATUS_LABELS) as DisplayStatus[]).filter((s) => statusCounts[s]).map((s) => (
                  <Link key={s} href={`/admin/questions?batch=${batch.id}&status=${s}`}><Badge tone={s === "LIVE" ? "green" : s === "SCHEDULED" ? "blue" : s === "IN_REVIEW" ? "amber" : s === "REJECTED" ? "red" : s === "APPROVED_UNSCHEDULED" ? "violet" : "slate"}>{DISPLAY_STATUS_LABELS[s]}: {statusCounts[s]}</Badge></Link>
                ))}
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Release: {batch.releaseAt ? <>{batch.releaseAt <= new Date() ? "live since" : "scheduled for"} <span className="font-medium">{formatDateTime(batch.releaseAt)}</span> (India time)</> : "not scheduled yet"}
              </p>
            </div>
            <Link href={`/admin/review?batch=${batch.id}`} className={btn.secondary}>Open review queue</Link>
          </div>
          {canSchedule && (
            <form action={schedule} className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
              <input type="hidden" name="id" value={batch.id} />
              <Field label="Release approved questions at (India time)">
                <input type="datetime-local" name="releaseAt" defaultValue={toIstInput(batch.releaseAt)} className={input} />
              </Field>
              <SubmitButton variant="secondary" pendingText="Saving…">Schedule</SubmitButton>
              <button name="when" value="now" className={btn.success}>Release now</button>
            </form>
          )}
        </Card>
      )}

      <div className="mb-3 flex gap-1">{tab("all", "All rows")}{tab("errors", "Errors")}{tab("ok", "Ready")}</div>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="px-3 py-2">Row</th><th>Result</th><th className="w-1/2">Question</th><th>Exam / topic</th><th>Answer</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {rows.map((r) => {
              const { raw, normalised } = r.data as { raw: RawRow; normalised: NormalisedRow | null };
              const errors = (r.errors as string[] | null) ?? [];
              const warnings = (r.warnings as string[] | null) ?? [];
              return (
                <tr key={r.id} className={r.action === "ERROR" ? "bg-red-50/50" : ""}>
                  <td className="px-3 py-2 font-mono text-xs">{r.rowNumber}</td>
                  <td className="py-2">
                    {r.action === "ERROR" ? <Badge tone="red">Error</Badge> : r.action === "UPDATE" ? <Badge tone="blue">Update</Badge> : <Badge tone="green">New</Badge>}
                    {r.question && <div className="mt-1"><Link href={`/admin/questions/${r.questionId}`} className="font-mono text-xs text-indigo-700">{r.question.code}</Link></div>}
                  </td>
                  <td className="py-2 pr-3">
                    <div className="line-clamp-3 whitespace-pre-line">{raw.question ?? <span className="text-slate-400">(empty)</span>}</div>
                    {errors.map((e) => <div key={e} className="mt-1 text-xs text-red-700">• {e}</div>)}
                    {warnings.map((w) => <div key={w} className="mt-1 text-xs text-amber-700">• {w}</div>)}
                  </td>
                  <td className="py-2 pr-3 text-xs text-slate-600">{raw.exam}<br />{raw.subject} › {raw.topic}</td>
                  <td className="py-2 pr-3 text-xs">{normalised ? describeAnswer(normalised.type, normalised.answer as AnswerKey) : raw.answer}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === SHOW && <p className="p-3 text-xs text-slate-500">Showing the first {SHOW} rows.</p>}
      </Card>
    </>
  );
}
