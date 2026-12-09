import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { Card, input, btn, PageHeader } from "@/components/ui";

export const metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  await requirePermission("audit.view");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const logs = await db.auditLog.findMany({
    where: q ? { OR: [{ action: { contains: q } }, { summary: { contains: q, mode: "insensitive" } }] } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true, email: true, mobile: true } } },
  });
  return (
    <>
      <PageHeader title="Audit log" description="Every admin change is recorded here and cannot be edited." />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Filter, e.g. approve or a question code" className={`${input} max-w-sm`} /><button className={btn.secondary}>Filter</button></form>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-4 py-2">When</th><th>Who</th><th>Action</th><th>Details</th></tr></thead>
          <tbody className="divide-y divide-slate-100">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap px-4 py-2 text-xs text-slate-500">{formatDateTime(l.createdAt)}</td>
                <td className="text-xs">{l.actor?.name || l.actor?.email || l.actor?.mobile || "system"}</td>
                <td className="font-mono text-xs">{l.action}</td>
                <td className="py-2 pr-4 text-xs text-slate-700">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
