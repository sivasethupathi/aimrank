"use client";

import { useActionState } from "react";
import Link from "next/link";
import { completeOnboarding, type OnboardingState } from "./actions";
import { btn, input } from "@/components/ui";

type ExamGroup = { category: string; exams: { id: string; name: string }[] };

export function OnboardingForm({ groups, languages, defaultName }: { groups: ExamGroup[]; languages: [string, string][]; defaultName: string }) {
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, {});
  return (
    <form action={action} className="space-y-6">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Your name</span>
        <input name="name" required defaultValue={defaultName} className={input} autoComplete="name" />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Preferred language</span>
        <select name="language" defaultValue="en" className={input}>
          {languages.map(([code, name]) => (
            <option key={code} value={code}>{name}</option>
          ))}
        </select>
      </label>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">Which exams are you preparing for?</legend>
        {groups.length === 0 && <p className="text-sm text-slate-500">Exams will appear here once they are set up.</p>}
        <div className="space-y-4">
          {groups.map((g) => (
            <div key={g.category}>
              <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{g.category}</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {g.exams.map((e) => (
                  <label key={e.id} className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:border-indigo-300 has-[:checked]:border-indigo-500 has-[:checked]:bg-indigo-50">
                    <input type="checkbox" name="examIds" value={e.id} className="accent-indigo-600" />
                    {e.name}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="consent" value="yes" className="mt-1 accent-indigo-600" />
        <span>
          I agree to the <Link href="/terms" className="text-indigo-600 underline">terms</Link> and{" "}
          <Link href="/privacy" className="text-indigo-600 underline">privacy notice</Link>. PublicExam stores my answers to measure my progress.
        </span>
      </label>
      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      <button disabled={pending} className={`${btn.primary} w-full`}>{pending ? "Saving…" : "Start preparing"}</button>
    </form>
  );
}
