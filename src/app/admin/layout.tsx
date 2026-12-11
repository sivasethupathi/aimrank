import Link from "next/link";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { hasPermission, ROLE_LABELS, type Permission } from "@/lib/auth/roles";

const NAV: { href: string; label: string; perm: Permission }[] = [
  { href: "/admin", label: "Dashboard", perm: "admin.access" },
  { href: "/admin/questions", label: "Question bank", perm: "admin.access" },
  { href: "/admin/imports", label: "Excel uploads", perm: "questions.import" },
  { href: "/admin/review", label: "Review queue", perm: "questions.review" },
  { href: "/admin/exams", label: "Exams", perm: "admin.access" },
  { href: "/admin/syllabus", label: "Subjects & topics", perm: "admin.access" },
  { href: "/admin/users", label: "Users & roles", perm: "users.view" },
  { href: "/admin/audit", label: "Audit log", perm: "audit.view" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requirePermission("admin.access");
  const roles = userRoles(user);
  return (
    <div className="flex min-h-full flex-1">
      <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block">
        <div className="px-5 py-4">
          <Link href="/admin" className="text-lg font-semibold text-indigo-700">PublicExam</Link>
          <div className="text-xs text-slate-500">Admin</div>
        </div>
        <nav className="space-y-0.5 px-3 text-sm">
          {NAV.filter((n) => hasPermission(roles, n.perm)).map((n) => (
            <Link key={n.href} href={n.href} className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-100">{n.label}</Link>
          ))}
        </nav>
        <div className="mt-8 border-t border-slate-100 px-5 py-4 text-xs text-slate-500">
          <div className="font-medium text-slate-700">{user.name || user.email || user.mobile}</div>
          <div>{roles.map((r) => ROLE_LABELS[r]).join(", ")}</div>
          <div className="mt-3 flex gap-3">
            <Link href="/" className="hover:text-slate-800">Site</Link>
            <form action="/logout" method="post"><button className="hover:text-slate-800">Log out</button></form>
          </div>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <nav className="flex gap-3 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 text-sm md:hidden">
          {NAV.filter((n) => hasPermission(roles, n.perm)).map((n) => (
            <Link key={n.href} href={n.href} className="whitespace-nowrap text-slate-700">{n.label}</Link>
          ))}
        </nav>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
