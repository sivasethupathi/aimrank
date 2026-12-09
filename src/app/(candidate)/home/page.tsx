import { requireCandidate } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { liveWhere } from "@/lib/questions/status";
import { Card, TextLink } from "@/components/ui";

export const metadata = { title: "Home" };

export default async function HomePage() {
  const user = await requireCandidate();
  const regs = await db.candidateExamRegistration.findMany({
    where: { userId: user.id },
    include: { exam: { include: { category: true } } },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
  });
  const counts = await Promise.all(
    regs.map((r) => db.question.count({ where: { ...liveWhere(), examMaps: { some: { examId: r.examId } } } })),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Hello, {user.name.split(" ")[0]}</h1>
        <p className="text-slate-600">Practice. Analyse. Improve. Succeed.</p>
      </div>

      <Card className="border-indigo-200 bg-indigo-50">
        <h2 className="font-semibold text-indigo-900">Your daily practice is being prepared</h2>
        <p className="mt-1 text-sm text-indigo-800">
          Soon this page will open with a fresh set of questions picked for you every day: new questions, ones you got wrong, and
          topics that need work. Relay practice, topic tests and full mock tests are coming next.
        </p>
      </Card>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-semibold">Your exams</h2>
          <TextLink href="/profile" className="text-sm">Change</TextLink>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {regs.map((r, i) => (
            <Card key={r.id}>
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{r.exam.category.name}</div>
              <div className="mt-0.5 font-semibold">{r.exam.name}</div>
              <div className="mt-2 text-sm text-slate-600">{counts[i].toLocaleString("en-IN")} practice questions available</div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
