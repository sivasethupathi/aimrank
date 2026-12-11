import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";
import { Badge, btn, Card, Field, Flash, input, PageHeader } from "@/components/ui";
import { createStage, createSyllabusVersion, createVersion, saveSyllabusTopics, setVersionStatus, updateExam } from "../actions";

export default async function ExamDetail({ params, searchParams }: PageProps<"/admin/exams/[id]">) {
  const user = await requirePermission("admin.access");
  const canManage = hasPermission(userRoles(user), "exams.manage");
  const { id } = await params;
  const sp = await searchParams;
  const exam = await db.exam.findUnique({
    where: { id },
    include: {
      category: true,
      versions: {
        orderBy: { createdAt: "asc" },
        include: {
          stages: {
            orderBy: { sortOrder: "asc" },
            include: {
              syllabusVersions: { orderBy: { createdAt: "desc" }, include: { items: { select: { topicId: true } } } },
              _count: { select: { questionMaps: true } },
            },
          },
        },
      },
    },
  });
  if (!exam) notFound();
  const subjects = await db.subject.findMany({ orderBy: { name: "asc" }, include: { topics: { orderBy: { name: "asc" } } } });

  return (
    <>
      <PageHeader
        title={exam.name}
        description={<>Code <span className="font-mono">{exam.code}</span> · {exam.category.name}. In Excel, write <span className="font-mono">{exam.code}</span> or <span className="font-mono">{exam.code}/STAGE</span> in the exam column.</>}
        actions={<Link href={`/admin/questions?exam=${exam.id}`} className={btn.secondary}>View questions</Link>}
      />
      <Flash ok={sp.ok} error={sp.error} />

      {canManage && (
        <Card className="mb-6">
          <form action={updateExam} className="grid gap-3 md:grid-cols-[1fr_2fr_auto_auto] md:items-end">
            <input type="hidden" name="id" value={exam.id} />
            <Field label="Name"><input name="name" defaultValue={exam.name} className={input} /></Field>
            <Field label="Description"><input name="description" defaultValue={exam.description ?? ""} className={input} /></Field>
            <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" name="isActive" defaultChecked={exam.isActive} className="accent-indigo-600" /> Visible to candidates</label>
            <button className={btn.secondary}>Save</button>
          </form>
        </Card>
      )}

      {exam.versions.map((v) => (
        <Card key={v.id} className="mb-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Exam pattern: {v.label} {v.status === "RETIRED" && <Badge>Retired</Badge>}</h2>
              <p className="text-xs text-slate-500">Effective from {formatDate(v.effectiveFrom)}</p>
            </div>
            {canManage && (
              <form action={setVersionStatus}>
                <input type="hidden" name="id" value={v.id} />
                <input type="hidden" name="status" value={v.status === "RETIRED" ? "ACTIVE" : "RETIRED"} />
                <button className={btn.small}>{v.status === "RETIRED" ? "Re-activate" : "Retire pattern"}</button>
              </form>
            )}
          </div>

          {v.stages.length === 0 && <p className="mb-4 text-sm text-slate-500">No stages yet. Add Prelims, Mains, Tier I and so on below.</p>}
          <div className="space-y-4">
            {v.stages.map((s) => {
              const active = s.syllabusVersions.find((sv) => sv.status === "ACTIVE") ?? s.syllabusVersions[0];
              const chosen = new Set(active?.items.map((i) => i.topicId));
              return (
                <div key={s.id} className="rounded-lg border border-slate-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-medium">{s.name} <span className="font-mono text-xs text-slate-500">{exam.code}/{s.code}</span></div>
                    <div className="text-xs text-slate-500">{s._count.questionMaps} questions mapped</div>
                  </div>
                  {active && (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-sm text-indigo-700">
                        Syllabus: {active.label} · {active.items.length} topics {s.syllabusVersions.length > 1 && `(${s.syllabusVersions.length - 1} older version${s.syllabusVersions.length > 2 ? "s" : ""} kept)`}
                      </summary>
                      {subjects.length === 0 ? (
                        <p className="mt-2 text-sm text-slate-500">No subjects or topics yet. Add them under <Link href="/admin/syllabus" className="text-indigo-600">Subjects &amp; topics</Link>, or let an Excel upload create them.</p>
                      ) : (
                        <form action={saveSyllabusTopics} className="mt-3">
                          <input type="hidden" name="examId" value={exam.id} />
                          <input type="hidden" name="syllabusVersionId" value={active.id} />
                          <div className="grid gap-4 md:grid-cols-3">
                            {subjects.map((sub) => (
                              <fieldset key={sub.id}>
                                <legend className="mb-1 text-xs font-semibold uppercase text-slate-500">{sub.name}</legend>
                                {sub.topics.map((t) => (
                                  <label key={t.id} className="flex items-center gap-2 text-sm">
                                    <input type="checkbox" name="topicIds" value={t.id} defaultChecked={chosen.has(t.id)} disabled={!canManage} className="accent-indigo-600" /> {t.name}
                                  </label>
                                ))}
                              </fieldset>
                            ))}
                          </div>
                          {canManage && <button className={`${btn.secondary} mt-3`}>Save syllabus</button>}
                        </form>
                      )}
                      {canManage && (
                        <form action={createSyllabusVersion} className="mt-4 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                          <input type="hidden" name="examId" value={exam.id} />
                          <input type="hidden" name="stageId" value={s.id} />
                          <input type="hidden" name="copyFrom" value={active.id} />
                          <Field label="Syllabus changed? New version label"><input name="label" required placeholder="2027 syllabus" className={input} /></Field>
                          <Field label="Effective from"><input name="effectiveFrom" type="date" className={input} /></Field>
                          <button className={btn.small}>Create new syllabus version</button>
                        </form>
                      )}
                    </details>
                  )}
                </div>
              );
            })}
          </div>

          {canManage && (
            <form action={createStage} className="mt-4 flex flex-wrap items-end gap-2">
              <input type="hidden" name="examId" value={exam.id} />
              <input type="hidden" name="examVersionId" value={v.id} />
              <Field label="Stage code"><input name="code" required placeholder="PRELIMS" className={`${input} font-mono uppercase`} /></Field>
              <Field label="Stage name"><input name="name" required placeholder="Preliminary exam" className={input} /></Field>
              <button className={btn.secondary}>Add stage</button>
            </form>
          )}
        </Card>
      ))}

      {canManage && (
        <Card>
          <h2 className="mb-1 font-semibold">Exam pattern changed?</h2>
          <p className="mb-3 text-sm text-slate-600">Add a new pattern version instead of editing the old one, so past tests stay linked to the pattern they used.</p>
          <form action={createVersion} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="examId" value={exam.id} />
            <Field label="Label"><input name="label" required placeholder="2027 notification" className={input} /></Field>
            <Field label="Effective from"><input name="effectiveFrom" type="date" className={input} /></Field>
            <button className={btn.secondary}>Add pattern version</button>
          </form>
        </Card>
      )}
    </>
  );
}
