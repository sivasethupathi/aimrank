import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { liveWhere } from "@/lib/questions/status";
import { formatDateTime } from "@/lib/format";
import { Badge, btn, Card, Flash, PageHeader, Stat } from "@/components/ui";

export const metadata = { title: "Admin" };

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  await requirePermission("admin.access");
  const sp = await searchParams;
  const now = new Date();
  const [live, scheduled, inReview, drafts, retired, exams, candidates, batches] = await Promise.all([
    db.question.count({ where: liveWhere(now) }),
    db.question.count({ where: { retiredAt: null, publishedVersionId: { not: null }, releaseAt: { gt: now } } }),
    db.questionVersion.count({ where: { status: "IN_REVIEW" } }),
    db.question.count({ where: { publishedVersionId: null, retiredAt: null, versions: { some: { status: { in: ["DRAFT", "REJECTED"] } } } } }),
    db.question.count({ where: { retiredAt: { not: null } } }),
    db.exam.count(),
    db.user.count({ where: { roles: { none: {} }, onboardedAt: { not: null } } }),
    db.importBatch.findMany({ orderBy: { createdAt: "desc" }, take: 5, include: { uploadedBy: { select: { name: true } } } }),
  ]);
  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Upload questions in Excel, get them reviewed, and schedule when each batch goes live."
        actions={<><Link href="/admin/imports" className={btn.primary}>Upload questions</Link><Link href="/admin/review" className={btn.secondary}>Review queue</Link></>}
      />
      {sp.denied && <Flash error="You don't have permission for that page." />}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Live questions" value={live} href="/admin/questions?status=LIVE" />
        <Stat label="Scheduled" value={scheduled} href="/admin/questions?status=SCHEDULED" />
        <Stat label="Waiting for review" value={inReview} href="/admin/review" />
        <Stat label="Drafts / rejected" value={drafts} href="/admin/questions?status=DRAFT" />
        <Stat label="Retired" value={retired} href="/admin/questions?status=RETIRED" />
        <Stat label="Exams set up" value={exams} href="/admin/exams" />
        <Stat label="Candidates" value={candidates} href="/admin/users" />
      </div>
      <Card className="mt-6">
        <h2 className="mb-3 font-semibold">Recent uploads</h2>
        {batches.length === 0 ? (
          <p className="text-sm text-slate-600">No uploads yet. <Link href="/admin/imports" className="text-indigo-600">Upload your first Excel file.</Link></p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {batches.map((b) => (
              <li key={b.id} className="flex items-center justify-between py-2">
                <Link href={`/admin/imports/${b.id}`} className="font-medium text-indigo-700">{b.name}</Link>
                <span className="flex items-center gap-3 text-slate-500">
                  <Badge tone={b.status === "IMPORTED" ? "green" : b.status === "DISCARDED" ? "slate" : "amber"}>{b.status === "VALIDATED" ? "Checked, not imported" : b.status === "IMPORTED" ? "Imported" : "Discarded"}</Badge>
                  {formatDateTime(b.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
