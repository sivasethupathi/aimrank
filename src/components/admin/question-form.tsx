"use client";

import { useActionState, useState } from "react";
import { saveQuestion, type QuestionFormState } from "@/app/admin/questions/actions";
import { btn, input } from "@/components/ui";

export type QuestionDefaults = Partial<Record<string, string>>;

const TYPES = [
  ["single", "Single choice (MCQ)"],
  ["multiple", "Multiple choice (more than one correct)"],
  ["truefalse", "True / False"],
  ["assertion", "Assertion and Reason"],
  ["numerical", "Numerical answer"],
  ["fill", "Fill in the blank"],
] as const;

function L({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function QuestionForm({ defaults, examOptions, subjectOptions, topicOptions, isEdit }: { defaults: QuestionDefaults; examOptions: string[]; subjectOptions: string[]; topicOptions: string[]; isEdit: boolean }) {
  const [state, action, pending] = useActionState<QuestionFormState, FormData>(saveQuestion, {});
  const [type, setType] = useState(defaults.question_type ?? "single");
  const hasOptions = !["numerical", "fill"].includes(type);
  const d = (k: string) => defaults[k] ?? "";

  return (
    <form action={action} className="space-y-6">
      {defaults.question_code && <input type="hidden" name="question_code" value={defaults.question_code} />}
      <datalist id="exam-codes">{examOptions.map((e) => <option key={e} value={e} />)}</datalist>
      <datalist id="subjects">{subjectOptions.map((e) => <option key={e} value={e} />)}</datalist>
      <datalist id="topics">{topicOptions.map((e) => <option key={e} value={e} />)}</datalist>

      <div className="grid gap-4 md:grid-cols-3">
        <L label="Question type">
          {isEdit ? (
            <><input type="hidden" name="question_type" value={type} /><input disabled value={TYPES.find((t) => t[0] === type)?.[1] ?? type} className={`${input} bg-slate-50`} /></>
          ) : (
            <select name="question_type" value={type} onChange={(e) => setType(e.target.value)} className={input}>
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          )}
        </L>
        <L label="Difficulty">
          <select name="difficulty" defaultValue={d("difficulty") || "moderate"} className={input}>
            <option value="easy">Easy</option><option value="moderate">Moderate</option><option value="difficult">Difficult</option><option value="very difficult">Very difficult</option>
          </select>
        </L>
        <L label="Language"><input name="language" defaultValue={d("language") || "en"} className={input} /></L>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <L label="Exam(s)" hint="Code or Code/Stage; separate several with ;"><input name="exam" list="exam-codes" required defaultValue={d("exam")} className={`${input} font-mono`} /></L>
        <L label="Subject"><input name="subject" list="subjects" required defaultValue={d("subject")} className={input} /></L>
        <L label="Topic"><input name="topic" list="topics" required defaultValue={d("topic")} className={input} /></L>
        <div className="grid grid-cols-2 gap-3">
          <L label="Subtopic"><input name="subtopic" defaultValue={d("subtopic")} className={input} /></L>
          <L label="Concept"><input name="concept" defaultValue={d("concept")} className={input} /></L>
        </div>
      </div>

      <L label="Question"><textarea name="question" required rows={4} defaultValue={d("question")} className={input} /></L>
      <L label="Image link (optional)"><input name="image_url" type="url" defaultValue={d("image_url")} placeholder="https://…" className={input} /></L>

      {hasOptions && (
        <div className="grid gap-3 md:grid-cols-2">
          {["a", "b", "c", "d", "e"].map((l) => (
            <L key={l} label={`Option ${l.toUpperCase()}${l === "e" ? " (optional)" : ""}`}>
              <input name={`option_${l}`} defaultValue={d(`option_${l}`) || (type === "truefalse" ? (l === "a" ? "True" : l === "b" ? "False" : "") : "")} className={input} />
            </L>
          ))}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-4">
        <L label="Correct answer" hint={type === "multiple" ? "Letters, e.g. A,C" : type === "numerical" ? "A number" : type === "fill" ? "Accepted answers separated by |" : "One letter, e.g. C"} className="md:col-span-2">
          <input name="answer" required defaultValue={d("answer")} className={input} />
        </L>
        {type === "numerical" && <L label="Tolerance"><input name="tolerance" defaultValue={d("tolerance")} className={input} /></L>}
        <L label="Marks"><input name="marks" defaultValue={d("marks") || "1"} className={input} /></L>
        <L label="Negative marks"><input name="negative_marks" defaultValue={d("negative_marks") || "0"} className={input} /></L>
      </div>

      <L label="Explanation"><textarea name="explanation" rows={3} defaultValue={d("explanation")} className={input} /></L>

      <div className="grid gap-4 md:grid-cols-3">
        <L label="Source">
          <select name="source_type" defaultValue={d("source_type") || "original"} className={input}>
            <option value="original">Original</option><option value="previous_year">Previous year paper</option><option value="licensed">Licensed</option>
          </select>
        </L>
        <L label="Source exam (if previous year)"><input name="source_exam" defaultValue={d("source_exam")} className={input} /></L>
        <L label="Source year"><input name="source_year" defaultValue={d("source_year")} className={input} /></L>
      </div>

      {isEdit && <L label="What changed? (kept in the history)"><input name="changeNote" className={input} placeholder="e.g. Fixed typo in option B" /></L>}

      {state.errors && state.errors.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <p className="font-medium">Please fix:</p>
          <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="sendToReview" defaultChecked className="accent-indigo-600" /> Send for review after saving</label>
        <button disabled={pending} className={btn.primary}>{pending ? "Saving…" : "Save question"}</button>
      </div>
      {isEdit && <p className="text-xs text-slate-500">If this question is already approved, saving creates a new version. Candidates keep seeing the approved version until the new one is approved.</p>}
    </form>
  );
}
