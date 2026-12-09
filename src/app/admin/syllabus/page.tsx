import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission } from "@/lib/auth/roles";
import { btn, Card, EmptyState, Flash, input, PageHeader } from "@/components/ui";
import { addChild, addSubject, addTopic, rename } from "./actions";

export const metadata = { title: "Subjects & topics" };

export default async function SyllabusPage({ searchParams }: PageProps<"/admin/syllabus">) {
  const user = await requirePermission("admin.access");
  const canManage = hasPermission(userRoles(user), "exams.manage");
  const sp = await searchParams;
  const subjects = await db.subject.findMany({
    orderBy: { name: "asc" },
    include: {
      topics: {
        orderBy: { name: "asc" },
        include: { subtopics: { orderBy: { name: "asc" } }, concepts: { orderBy: { name: "asc" } }, _count: { select: { questionMaps: true } } },
      },
    },
  });
  return (
    <>
      <PageHeader
        title="Subjects & topics"
        description="One shared list for all exams: Subject → Topic → Subtopic / Concept. Each exam stage picks the topics in its syllabus. Excel uploads can also create missing ones."
      />
      <Flash ok={sp.ok} error={sp.error} />
      {canManage && (
        <form action={addSubject} className="mb-6 flex gap-2">
          <input name="name" required placeholder="New subject, e.g. Quantitative Aptitude" className={`${input} max-w-md`} />
          <button className={btn.primary}>Add subject</button>
        </form>
      )}
      {subjects.length === 0 && <EmptyState title="No subjects yet" />}
      <div className="space-y-4">
        {subjects.map((s) => (
          <Card key={s.id}>
            <details>
              <summary className="cursor-pointer font-semibold">
                {s.name} <span className="text-sm font-normal text-slate-500">· {s.topics.length} topics</span>
              </summary>
              {canManage && (
                <form action={rename} className="mt-3 flex gap-2">
                  <input type="hidden" name="kind" value="subject" />
                  <input type="hidden" name="id" value={s.id} />
                  <input name="name" defaultValue={s.name} className={`${input} max-w-xs`} />
                  <button className={btn.small}>Rename</button>
                </form>
              )}
              <ul className="mt-4 space-y-3">
                {s.topics.map((t) => (
                  <li key={t.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{t.name}</span>
                      <span className="text-xs text-slate-500">{t._count.questionMaps} questions</span>
                    </div>
                    {(t.subtopics.length > 0 || t.concepts.length > 0) && (
                      <div className="mt-1 text-xs text-slate-600">
                        {t.subtopics.length > 0 && <div>Subtopics: {t.subtopics.map((x) => x.name).join(", ")}</div>}
                        {t.concepts.length > 0 && <div>Concepts: {t.concepts.map((x) => x.name).join(", ")}</div>}
                      </div>
                    )}
                    {canManage && (
                      <form action={addChild} className="mt-2 flex flex-wrap gap-2">
                        <input type="hidden" name="topicId" value={t.id} />
                        <select name="kind" className="rounded-md border border-slate-300 px-2 text-xs">
                          <option value="concept">Concept</option>
                          <option value="subtopic">Subtopic</option>
                        </select>
                        <input name="name" required placeholder="Name" className="rounded-md border border-slate-300 px-2 py-1 text-xs" />
                        <button className={btn.small}>Add</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
              {canManage && (
                <form action={addTopic} className="mt-3 flex gap-2">
                  <input type="hidden" name="subjectId" value={s.id} />
                  <input name="name" required placeholder={`New topic in ${s.name}`} className={`${input} max-w-sm`} />
                  <button className={btn.secondary}>Add topic</button>
                </form>
              )}
            </details>
          </Card>
        ))}
      </div>
    </>
  );
}
