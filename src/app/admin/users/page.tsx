import { db } from "@/lib/db";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission, ROLE_LABELS } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";
import { AdminRole } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { Badge, btn, Card, Field, Flash, input, PageHeader } from "@/components/ui";
import { addStaff, setRoles, setStatus } from "./actions";

export const metadata = { title: "Users & roles" };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const actor = await requirePermission("users.view");
  const canManage = hasPermission(userRoles(actor), "users.manage");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const show = sp.show === "staff" ? "staff" : "all";
  const where: Prisma.UserWhereInput = {
    ...(show === "staff" ? { roles: { some: {} } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { mobile: { contains: q } }] } : {}),
  };
  const [users, total] = await Promise.all([
    db.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 100, include: { roles: true, registrations: { include: { exam: { select: { code: true } } } } } }),
    db.user.count({ where }),
  ]);
  const allRoles = Object.values(AdminRole);
  return (
    <>
      <PageHeader title="Users & roles" description="Candidates and staff share one account system. Give staff a role to open the admin panel." />
      <Flash ok={sp.ok} error={sp.error} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search name, email or mobile" className={`${input} max-w-sm`} />
        <select name="show" defaultValue={show} className={`${input} w-40`}><option value="all">Everyone</option><option value="staff">Staff only</option></select>
        <button className={btn.secondary}>Search</button>
      </form>
      <Card className="overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="px-4 py-2">Person</th><th>Exams</th><th>Joined</th><th>Roles</th></tr></thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-2">
                  <div className="font-medium">{u.name || "—"} {u.status !== "ACTIVE" && <Badge tone="red">{u.status.toLowerCase()}</Badge>}</div>
                  <div className="text-xs text-slate-500">{[u.email, u.mobile].filter(Boolean).join(" · ")}</div>
                </td>
                <td className="py-2 text-xs text-slate-600">{u.registrations.map((r) => r.exam.code).join(", ") || "—"}</td>
                <td className="py-2 text-xs text-slate-600">{formatDate(u.createdAt)}</td>
                <td className="py-2 pr-4">
                  {canManage ? (
                    <details>
                      <summary className="cursor-pointer text-xs">{u.roles.length ? u.roles.map((r) => ROLE_LABELS[r.role]).join(", ") : <span className="text-slate-400">Candidate</span>}</summary>
                      <form action={setRoles} className="mt-2 space-y-1">
                        <input type="hidden" name="userId" value={u.id} />
                        {allRoles.map((r) => (
                          <label key={r} className="flex items-center gap-2 text-xs"><input type="checkbox" name="roles" value={r} defaultChecked={u.roles.some((x) => x.role === r)} className="accent-indigo-600" /> {ROLE_LABELS[r]}</label>
                        ))}
                        <button className={btn.small}>Save roles</button>
                      </form>
                      {u.id !== actor.id && (
                        <form action={setStatus} className="mt-2">
                          <input type="hidden" name="userId" value={u.id} />
                          <input type="hidden" name="status" value={u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                          <button className="text-xs text-red-600">{u.status === "ACTIVE" ? "Suspend account" : "Re-activate account"}</button>
                        </form>
                      )}
                    </details>
                  ) : (
                    <span className="text-xs">{u.roles.map((r) => ROLE_LABELS[r.role]).join(", ") || "Candidate"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="mt-2 text-xs text-slate-500">{total} people{total > 100 && ", showing the newest 100"}.</p>
      {canManage && (
        <Card className="mt-6">
          <h2 className="mb-3 font-semibold">Add a staff member</h2>
          <form action={addStaff} className="grid gap-3 md:grid-cols-4 md:items-end">
            <Field label="Email or mobile"><input name="identifier" required className={input} /></Field>
            <Field label="Name"><input name="name" className={input} /></Field>
            <Field label="Role"><select name="role" className={input}>{allRoles.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select></Field>
            <button className={btn.primary}>Add</button>
          </form>
        </Card>
      )}
    </>
  );
}
