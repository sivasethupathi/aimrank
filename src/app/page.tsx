import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/session";
import { btn } from "@/components/ui";

const FEATURES = [
  { title: "Daily practice", body: "Fresh questions every day, picked from your exam's syllabus, your mistakes and your weak topics." },
  { title: "Real mock tests", body: "Full-length mocks with the real pattern, timing and negative marking. Answers only after you submit." },
  { title: "Know your weak spots", body: "Subject, topic and concept-level analysis that shows exactly where you lose marks." },
  { title: "Improvement Centre", body: "Every wrong answer becomes a revision plan, with new questions to prove you really learnt it." },
];

const EXAMS = ["Banking", "SSC", "UPSC", "TNPSC", "Railways", "Insurance", "JEE", "NEET", "JAIIB / CAIIB"];

export default async function Landing() {
  const user = await getCurrentUser();
  const cta = user ? (user.roles.length ? "/admin" : "/home") : "/login";
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <span className="text-lg font-semibold text-indigo-700">PublicExam</span>
        <Link href={cta} className={btn.secondary}>{user ? "Open" : "Log in"}</Link>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4">
        <section className="py-16 text-center sm:py-24">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">Practice. Analyse. Improve. Succeed.</h1>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-slate-600">
            PublicExam remembers every answer you give, finds the gaps in your preparation and helps you close them before exam day.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link href={cta} className={`${btn.primary} px-6 py-3 text-base`}>Start practising free</Link>
          </div>
          <div className="mt-10 flex flex-wrap justify-center gap-2">
            {EXAMS.map((e) => <span key={e} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-sm text-slate-600">{e}</span>)}
          </div>
        </section>
        <section className="grid gap-4 pb-20 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="rounded-xl border border-slate-200 bg-white p-6">
              <h2 className="font-semibold">{f.title}</h2>
              <p className="mt-1 text-sm text-slate-600">{f.body}</p>
            </div>
          ))}
        </section>
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <Link href="/terms" className="hover:underline">Terms</Link> · <Link href="/privacy" className="hover:underline">Privacy</Link> · Practice rankings are not official exam ranks.
      </footer>
    </div>
  );
}
