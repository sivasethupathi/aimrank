import { requireUser } from "@/lib/auth/dal";
import { db } from "@/lib/db";
import { LANGUAGES } from "@/lib/questions/constants";
import { OnboardingForm } from "./onboarding-form";

export const metadata = { title: "Set up your preparation" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const categories = await db.examCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { exams: { where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } } },
  });
  const groups = categories.filter((c) => c.exams.length).map((c) => ({ category: c.name, exams: c.exams }));
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-12">
      <h1 className="text-2xl font-semibold">Welcome to PublicExam</h1>
      <p className="mb-8 mt-1 text-slate-600">Tell us a little about your preparation so we can pick the right questions for you.</p>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <OnboardingForm groups={groups} languages={Object.entries(LANGUAGES)} defaultName={user.name} />
      </div>
    </main>
  );
}
