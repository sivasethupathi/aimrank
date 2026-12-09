import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission } from "@/lib/auth/roles";
import { loadQuestion } from "@/lib/questions/queries";
import { displayStatus } from "@/lib/questions/status";
import type { AnswerKey } from "@/lib/questions/answer";
import { DIFFICULTY_LABELS, LANGUAGES, QUESTION_TYPE_LABELS, SOURCE_LABELS } from "@/lib/questions/constants";
import { formatDateTime, toIstInput } from "@/lib/format";
import { Badge, btn, Card, Field, Flash, input, PageHeader } from "@/components/ui";
import { QuestionPreview } from "@/components/admin/question-preview";
import { StatusBadge } from "@/components/admin/status-badge";
import { questionAction } from "../actions";

const VERSION_TONE = { DRAFT: "slate", IN_REVIEW: "amber", APPROVED: "green", REJECTED: "red", SUPERSEDED: "slate" } as const;

export default async function QuestionDetail({ params, searchParams }: PageProps<"/admin/questions/[id]">) {
  const user = await requirePermission("admin.access");
  const roles = userRoles(user);
  const { id } = await params;
  const sp = await searchParams;
  const q = await loadQuestion(id);
  if (!q) notFound();
  const latest = q.versions[0];
  const published = q.versions.find((v) => v.id === q.publishedVersionId);
  const status = displayStatus(q, latest.status);
  const history = await db.auditLog.findMany({ where: { entityType: "question", entityId: id }, orderBy: { createdAt: "desc" }, take: 20, include: { actor: { select: { name: true, email: true } } } });
  const tm = q.topicMaps[0];

  const op = (name: string, label: string, variant: keyof typeof btn = "secondary", extra?: React.ReactNode) => (
    <form action={questionAction} className="flex items-end gap-2">
      <input type="hidden" name="id" value={q.id} />
      <input type="hidden" name="op" value={name} />
      {extra}
      <button className={btn[variant]}>{label}</button>
    </form>
  );

  const show = (v: typeof latest) => (
    <QuestionPreview type={q.type} stem={v.stem} imageUrl={v.imageUrl} options={v.options} answer={(v.answerKeys[0]?.correct as AnswerKey) ?? null} explanation={v.explanation} />
  );

  return (
    <>
      <PageHeader
        title={q.code}
        description={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={status} /> {QUESTION_TYPE_LABELS[q.type]} · {LANGUAGES[q.language] ?? q.language}</span>}
        actions={
          <>
            {hasPermission(roles, "questions.edit") && !q.retiredAt && <Link href={`/admin/questions/${q.id}/edit`} className={btn.primary}>Edit</Link>}
            {hasPermission(roles, "questions.edit") && (latest.status === "DRAFT" || latest.status === "REJECTED") && op("submit", "Send for review")}
          </>
        }
      />
      <Flash ok={sp.ok} error={sp.error} />

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-6">
          {published && (
            <Card>
              <h2 className="mb-3 text-sm font-semibold text-slate-500">What candidates see · version {published.versionNumber}</h2>
              {show(published)}
            </Card>
          )}
          {latest.id !== published?.id && (
            <Card className="border-amber-200">
              <h2 className="mb-3 text-sm font-semibold text-slate-500">
                {published ? "Pending change" : "Current draft"} · version {latest.versionNumber} <Badge tone={VERSION_TONE[latest.status]}>{latest.status.replace("_", " ").toLowerCase()}</Badge>
              </h2>
              {show(latest)}
            </Card>
          )}
          <Card>
            <h2 className="mb-3 font-semibold">History</h2>
            <ul className="space-y-2 text-sm">
              {q.reviews.map((r) => (
                <li key={r.id}><Badge tone={r.decision === "APPROVED" ? "green" : "red"}>{r.decision === "APPROVED" ? "Approved" : "Sent back"}</Badge> v{r.version.versionNumber} by {r.reviewer.name || r.reviewer.email} · {formatDateTime(r.createdAt)}{r.notes && <span className="text-slate-600"> · “{r.notes}”</span>}</li>
              ))}
              {history.map((h) => (
                <li key={h.id} className="text-slate-600">{h.summary ?? h.action} · {h.actor?.name || h.actor?.email || "system"} · {formatDateTime(h.createdAt)}</li>
              ))}
            </ul>
            <h3 className="mb-2 mt-5 text-sm font-semibold">Versions</h3>
            <ul className="space-y-1 text-sm">
              {q.versions.map((v) => (
                <li key={v.id}>v{v.versionNumber} <Badge tone={VERSION_TONE[v.status]}>{v.status.replace("_", " ").toLowerCase()}</Badge> · {v.author?.name || v.author?.email || "—"} · {formatDateTime(v.createdAt)}{v.changeNote && <span className="text-slate-500"> · {v.changeNote}</span>}</li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <dl className="space-y-2 text-sm">
              <div><dt className="text-slate-500">Exams</dt><dd>{q.examMaps.map((m) => `${m.exam.code}${m.stage ? "/" + m.stage.code : ""}`).join(", ") || "—"}</dd></div>
              <div><dt className="text-slate-500">Syllabus</dt><dd>{tm ? <>{tm.topic.subject.name} › {tm.topic.name}{tm.subtopic && ` › ${tm.subtopic.name}`}{tm.concept && ` › ${tm.concept.name}`}</> : "—"}</dd></div>
              <div><dt className="text-slate-500">Difficulty · marks</dt><dd>{DIFFICULTY_LABELS[latest.difficulty]} · +{latest.marks.toString()} / −{latest.negativeMarks.toString()}</dd></div>
              <div><dt className="text-slate-500">Source</dt><dd>{q.source ? `${SOURCE_LABELS[q.source.sourceType]}${q.source.examName ? ` · ${q.source.examName}` : ""}${q.source.year ? ` ${q.source.year}` : ""}` : "—"}</dd></div>
              {q.batch && <div><dt className="text-slate-500">Batch</dt><dd><Link href={`/admin/imports/${q.batch.id}`} className="text-indigo-600">{q.batch.name}</Link></dd></div>}
              <div><dt className="text-slate-500">Release</dt><dd>{q.releaseAt ? formatDateTime(q.releaseAt) : "Not scheduled"}</dd></div>
            </dl>
          </Card>
          {hasPermission(roles, "questions.schedule") && q.publishedVersionId && !q.retiredAt && (
            <Card>
              <h2 className="mb-3 font-semibold">Release</h2>
              <div className="space-y-3">
                {op("schedule", "Schedule", "secondary", <Field label="Go live at (India time)"><input type="datetime-local" name="releaseAt" defaultValue={toIstInput(q.releaseAt)} className={input} /></Field>)}
                <div className="flex flex-wrap gap-2">
                  {status !== "LIVE" && op("release-now", "Release now", "success")}
                  {q.releaseAt && op("unschedule", "Hide from candidates", "danger")}
                </div>
              </div>
            </Card>
          )}
          {hasPermission(roles, "questions.retire") && (
            <Card>
              <h2 className="mb-1 font-semibold">{q.retiredAt ? "Retired" : "Retire"}</h2>
              <p className="mb-3 text-sm text-slate-600">{q.retiredAt ? `Retired on ${formatDateTime(q.retiredAt)}.` : "Retired questions stop appearing in new practice and tests. Nothing is deleted."}</p>
              {q.retiredAt ? op("restore", "Restore") : op("retire", "Retire question", "danger")}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
