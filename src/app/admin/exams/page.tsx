import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission } from "@/lib/auth/roles";
import { Badge, btn, Card, EmptyState, Field, Flash, input, PageHeader } from "@/components/ui";
import { createCategory, createExam } from "./actions";

export const metadata = { title: "Exams" };

export default async function ExamsPage({ searchParams }: PageProps<"/admin/exams">) {
  const user = await requirePermission("admin.access");
  const canManage = hasPermission(userRoles(user), "exams.manage");
  const sp = await searchParams;
  const categories = await db.examCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { exams: { orderBy: { name: "asc" }, include: { _count: { select: { questionMaps: true, registrations: true } }, versions: { include: { stages: true } } } } },
  });
  return (
    <>
      <PageHeader title="Exams" description="Each exam has a short code (used in your Excel files), one or more stages, and a syllabus per stage." />
      <Flash ok={sp.ok} error={sp.error} />
      {categories.length === 0 && <EmptyState title="No exams yet">Start by adding a category such as Banking or TNPSC, then add exams under it.</EmptyState>}
      <div className="space-y-6">
        {categories.map((c) => (
          <Card key={c.id}>
            <h2 className="mb-3 font-semibold">{c.name}</h2>
            {c.exams.length === 0 ? (
              <p className="text-sm text-slate-500">No exams in this category yet.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-slate-500">
                  <tr><th className="py-2">Code</th><th>Name</th><th>Stages</th><th className="text-right">Questions</th><th className="text-right">Candidates</th><th /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.exams.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2 font-mono text-xs">{e.code}</td>
                      <td>{e.name} {!e.isActive && <Badge>Hidden</Badge>}</td>
                      <td className="text-slate-600">{e.versions.flatMap((v) => v.stages.map((s) => s.code)).join(", ") || "—"}</td>
                      <td className="text-right">{e._count.questionMaps}</td>
                      <td className="text-right">{e._count.registrations}</td>
                      <td className="text-right"><Link href={`/admin/exams/${e.id}`} className="text-indigo-600">Open</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        ))}
      </div>
      {canManage && (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <Card>
            <h2 className="mb-3 font-semibold">Add an exam</h2>
            <form action={createExam} className="space-y-3">
              <Field label="Category">
                <select name="categoryId" required className={input}>
                  <option value="">Choose…</option>
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Code" hint="Short and unique; you will type it in Excel. Example: TNPSC-G1, IBPS-PO, SSC-CGL.">
                <input name="code" required className={`${input} font-mono uppercase`} placeholder="TNPSC-G1" />
              </Field>
              <Field label="Name"><input name="name" required className={input} placeholder="TNPSC Group I" /></Field>
              <Field label="Description (optional)"><input name="description" className={input} /></Field>
              <button className={btn.primary}>Add exam</button>
            </form>
          </Card>
          <Card>
            <h2 className="mb-3 font-semibold">Add a category</h2>
            <form action={createCategory} className="space-y-3">
              <Field label="Name"><input name="name" required className={input} placeholder="Banking" /></Field>
              <button className={btn.secondary}>Add category</button>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}
