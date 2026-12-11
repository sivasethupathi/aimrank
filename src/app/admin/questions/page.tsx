import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission } from "@/lib/auth/roles";
import { displayStatus, DISPLAY_STATUS_LABELS, type DisplayStatus } from "@/lib/questions/status";
import { statusWhere } from "@/lib/questions/queries";
import { QUESTION_TYPE_LABELS } from "@/lib/questions/constants";
import { formatDateTime } from "@/lib/format";
import type { Prisma } from "@/generated/prisma/client";
import { Badge, btn, Card, Flash, input, PageHeader } from "@/components/ui";
import { StatusBadge } from "@/components/admin/status-badge";
import { submitSelected } from "./actions";

export const metadata = { title: "Question bank" };
const PAGE = 50;

export default async function QuestionsPage({ searchParams }: PageProps<"/admin/questions">) {
  const user = await requirePermission("admin.access");
  const canEdit = hasPermission(userRoles(user), "questions.edit");
  const sp = await searchParams;
  const s = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const status = (s("status") || undefined) as DisplayStatus | undefined;
  const page = Math.max(1, Number(s("page")) || 1);

  const where: Prisma.QuestionWhereInput = {
    ...statusWhere(status),
    ...(s("exam") ? { examMaps: { some: { examId: s("exam") } } } : {}),
    ...(s("subject") ? { topicMaps: { some: { topic: { subjectId: s("subject") } } } } : {}),
    ...(s("batch") ? { batchId: s("batch") } : {}),
    ...(s("q")
      ? { OR: [{ code: { contains: s("q"), mode: "insensitive" } }, { versions: { some: { stem: { contains: s("q"), mode: "insensitive" } } } }] }
      : {}),
  };
  const [total, questions, exams, subjects] = await Promise.all([
    db.question.count({ where }),
    db.question.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE,
      take: PAGE,
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { stem: true, status: true, versionNumber: true } },
        topicMaps: { take: 1, include: { topic: { include: { subject: true } } } },
        examMaps: { include: { exam: { select: { code: true } } } },
      },
    }),
    db.exam.findMany({ orderBy: { code: "asc" }, select: { id: true, code: true } }),
    db.subject.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([k, v]) => k !== "page" && k !== "ok" && k !== "error" && typeof v === "string") as [string, string][]);
  const back = `/admin/questions?${qs}`;

  return (
    <>
      <PageHeader
        title="Question bank"
        description="One central bank for every exam. A question can be mapped to several exams."
        actions={canEdit && <><Link href="/admin/questions/new" className={btn.secondary}>New question</Link><Link href="/admin/imports" className={btn.primary}>Excel upload</Link></>}
      />
      <Flash ok={sp.ok} error={sp.error} />
      <form className="mb-4 grid gap-2 md:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        {s("batch") && <input type="hidden" name="batch" value={s("batch")} />}
        <input name="q" defaultValue={s("q")} placeholder="Search text or code" className={input} />
        <select name="status" defaultValue={s("status")} className={input}>
          <option value="">Any status</option>
          {(Object.keys(DISPLAY_STATUS_LABELS) as DisplayStatus[]).map((k) => <option key={k} value={k}>{DISPLAY_STATUS_LABELS[k]}</option>)}
        </select>
        <select name="exam" defaultValue={s("exam")} className={input}>
          <option value="">Any exam</option>
          {exams.map((e) => <option key={e.id} value={e.id}>{e.code}</option>)}
        </select>
        <select name="subject" defaultValue={s("subject")} className={input}>
          <option value="">Any subject</option>
          {subjects.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <button className={btn.secondary}>Filter</button>
      </form>
      {s("batch") && <p className="mb-3 text-sm text-slate-600">Showing one batch only. <Link href="/admin/questions" className="text-indigo-600">Show all</Link></p>}

      <form action={submitSelected}>
        <input type="hidden" name="back" value={back} />
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr><th className="w-8 px-3 py-2" /><th>Code</th><th className="w-1/2">Question</th><th>Exam · topic</th><th>Status</th><th>Added</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {questions.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">No questions match.</td></tr>}
              {questions.map((q) => {
                const v = q.versions[0];
                const st = displayStatus(q, v.status);
                const tm = q.topicMaps[0];
                return (
                  <tr key={q.id}>
                    <td className="px-3 py-2">{canEdit && (v.status === "DRAFT" || v.status === "REJECTED") && <input type="checkbox" name="questionId" value={q.id} className="accent-indigo-600" />}</td>
                    <td className="py-2"><Link href={`/admin/questions/${q.id}`} className="font-mono text-xs font-medium text-indigo-700">{q.code}</Link><div className="text-xs text-slate-400">v{v.versionNumber}</div></td>
                    <td className="py-2 pr-3"><div className="line-clamp-2">{v.stem}</div><div className="mt-0.5 text-xs text-slate-500">{QUESTION_TYPE_LABELS[q.type]}</div></td>
                    <td className="py-2 pr-3 text-xs text-slate-600">{q.examMaps.map((m) => m.exam.code).join(", ")}<br />{tm && `${tm.topic.subject.name} › ${tm.topic.name}`}</td>
                    <td className="py-2"><StatusBadge status={st} />{st === "LIVE" && v.status === "IN_REVIEW" && <div className="mt-1"><Badge tone="amber">Edit in review</Badge></div>}</td>
                    <td className="py-2 pr-3 text-xs text-slate-500">{formatDateTime(q.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
          {canEdit ? <button className={btn.secondary}>Send ticked drafts for review</button> : <span />}
          <div className="flex items-center gap-3 text-slate-600">
            <span>{total === 0 ? "0" : `${(page - 1) * PAGE + 1}–${Math.min(page * PAGE, total)}`} of {total}</span>
            {page > 1 && <Link href={`?${qs}&page=${page - 1}`} className={btn.small}>Previous</Link>}
            {page * PAGE < total && <Link href={`?${qs}&page=${page + 1}`} className={btn.small}>Next</Link>}
          </div>
        </div>
      </form>
    </>
  );
}
