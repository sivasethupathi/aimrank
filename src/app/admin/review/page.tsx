import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import type { AnswerKey } from "@/lib/questions/answer";
import { QUESTION_TYPE_LABELS, DIFFICULTY_LABELS, LANGUAGES } from "@/lib/questions/constants";
import { formatDateTime } from "@/lib/format";
import { Badge, btn, Card, EmptyState, Flash, input, PageHeader } from "@/components/ui";
import { QuestionPreview } from "@/components/admin/question-preview";
import { SubmitButton } from "@/components/admin/submit-button";
import { review } from "./actions";

export const metadata = { title: "Review queue" };
const PAGE = 25;

export default async function ReviewPage({ searchParams }: PageProps<"/admin/review">) {
  const user = await requirePermission("questions.review");
  const isSuper = userRoles(user).includes("SUPER_ADMIN");
  const sp = await searchParams;
  const batchId = typeof sp.batch === "string" ? sp.batch : undefined;
  const where = { status: "IN_REVIEW" as const, ...(batchId ? { question: { batchId } } : {}) };
  const [total, versions, batches] = await Promise.all([
    db.questionVersion.count({ where }),
    db.questionVersion.findMany({
      where,
      orderBy: { createdAt: "asc" },
      take: PAGE,
      include: {
        options: { orderBy: { sortOrder: "asc" } },
        answerKeys: { where: { isCurrent: true } },
        author: { select: { name: true, email: true } },
        question: {
          include: {
            batch: { select: { id: true, name: true } },
            topicMaps: { include: { topic: { include: { subject: true } }, concept: true } },
            examMaps: { include: { exam: true, stage: true } },
            source: true,
            publishedVersion: { select: { versionNumber: true, stem: true } },
          },
        },
      },
    }),
    db.importBatch.findMany({ where: { questions: { some: { versions: { some: { status: "IN_REVIEW" } } } } }, select: { id: true, name: true }, orderBy: { createdAt: "desc" } }),
  ]);
  const back = batchId ? `/admin/review?batch=${batchId}` : "/admin/review";
  const approvable = versions.filter((v) => isSuper || v.authorId !== user.id);

  return (
    <>
      <PageHeader
        title="Review queue"
        description="Check each question's wording, answer, explanation and topic. Approved questions go live when their batch is released."
        actions={
          batches.length > 0 && (
            <form className="flex gap-2">
              <select name="batch" defaultValue={batchId ?? ""} className={input}>
                <option value="">All batches</option>
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <button className={btn.secondary}>Filter</button>
            </form>
          )
        }
      />
      <Flash ok={sp.ok} error={sp.error} />
      {total === 0 ? (
        <EmptyState title="Nothing waiting for review">New uploads appear here once they are imported.</EmptyState>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">{total} waiting{total > PAGE && `, showing the oldest ${PAGE}`}.</p>
            {approvable.length > 1 && (
              <form action={review}>
                <input type="hidden" name="back" value={back} />
                <input type="hidden" name="decision" value="APPROVED" />
                {approvable.map((v) => <input key={v.id} type="hidden" name="versionId" value={v.id} />)}
                <SubmitButton variant="success" confirm={`Approve all ${approvable.length} questions shown on this page?`}>Approve all {approvable.length} shown</SubmitButton>
              </form>
            )}
          </div>
          <div className="space-y-4">
            {versions.map((v) => {
              const q = v.question;
              const own = v.authorId === user.id;
              const tm = q.topicMaps[0];
              return (
                <Card key={v.id}>
                  <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
                    <Link href={`/admin/questions/${q.id}`} className="font-mono font-semibold text-indigo-700">{q.code}</Link>
                    <Badge>{QUESTION_TYPE_LABELS[q.type]}</Badge>
                    <Badge>{DIFFICULTY_LABELS[v.difficulty]}</Badge>
                    <Badge>{LANGUAGES[q.language] ?? q.language}</Badge>
                    <Badge tone="indigo">+{v.marks.toString()} / −{v.negativeMarks.toString()}</Badge>
                    {q.publishedVersion && <Badge tone="blue">Edit of live v{q.publishedVersion.versionNumber}</Badge>}
                    {q.batch && <span className="text-slate-500">Batch: {q.batch.name}</span>}
                  </div>
                  <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
                    <div>
                      <QuestionPreview type={q.type} stem={v.stem} imageUrl={v.imageUrl} options={v.options} answer={(v.answerKeys[0]?.correct as AnswerKey) ?? null} explanation={v.explanation} />
                      {q.publishedVersion && q.publishedVersion.stem !== v.stem && (
                        <details className="mt-3 text-sm"><summary className="cursor-pointer text-slate-500">Show current live wording</summary><p className="mt-1 whitespace-pre-line text-slate-600">{q.publishedVersion.stem}</p></details>
                      )}
                    </div>
                    <div className="space-y-2 text-sm text-slate-600">
                      <div><span className="text-slate-500">Exams:</span> {q.examMaps.map((m) => `${m.exam.code}${m.stage ? "/" + m.stage.code : ""}`).join(", ")}</div>
                      {tm && <div><span className="text-slate-500">Topic:</span> {tm.topic.subject.name} › {tm.topic.name}{tm.concept && ` › ${tm.concept.name}`}</div>}
                      {q.source && <div><span className="text-slate-500">Source:</span> {q.source.sourceType.replace("_", " ").toLowerCase()}{q.source.examName && ` · ${q.source.examName}`}{q.source.year && ` ${q.source.year}`}</div>}
                      <div><span className="text-slate-500">By:</span> {v.author?.name || v.author?.email || "—"} · {formatDateTime(v.createdAt)}</div>
                    </div>
                  </div>
                  <form action={review} className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <input type="hidden" name="back" value={back} />
                    <input type="hidden" name="versionId" value={v.id} />
                    <input name="notes" placeholder="Note (required to send back)" className={`${input} max-w-md flex-1`} />
                    {own && !isSuper ? (
                      <span className="text-xs text-slate-500">You uploaded this; another reviewer must approve it.</span>
                    ) : (
                      <button name="decision" value="APPROVED" className={btn.success}>Approve{own && " (your own upload)"}</button>
                    )}
                    <button name="decision" value="REJECTED" className={btn.danger}>Send back</button>
                  </form>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
