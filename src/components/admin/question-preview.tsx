import type { QuestionType } from "@/generated/prisma/enums";
import { describeAnswer, type AnswerKey } from "@/lib/questions/answer";

type Props = {
  type: QuestionType;
  stem: string;
  imageUrl?: string | null;
  options: { label: string; content: string }[];
  answer: AnswerKey | null;
  explanation?: string | null;
};

/** Renders a question the way a reviewer needs to see it, with the correct answer highlighted. */
export function QuestionPreview({ type, stem, imageUrl, options, answer, explanation }: Props) {
  const correct = new Set(answer && "options" in answer ? answer.options : []);
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-line text-slate-900">{stem}</p>
      {imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="max-h-64 rounded border border-slate-200" />
      )}
      {options.length > 0 && (
        <ul className="space-y-1.5">
          {options.map((o) => (
            <li key={o.label} className={`flex gap-2 rounded-lg border px-3 py-2 text-sm ${correct.has(o.label) ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-900" : "border-slate-200"}`}>
              <span className="font-mono text-slate-500">{o.label}.</span>
              <span className="whitespace-pre-line">{o.content}</span>
              {correct.has(o.label) && <span className="ml-auto text-xs">✓ correct</span>}
            </li>
          ))}
        </ul>
      )}
      {answer && !("options" in answer) && (
        <p className="text-sm"><span className="text-slate-500">Correct answer:</span> <span className="font-medium text-emerald-800">{describeAnswer(type, answer)}</span></p>
      )}
      {explanation ? (
        <div className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><span className="font-medium">Explanation: </span><span className="whitespace-pre-line">{explanation}</span></div>
      ) : (
        <p className="text-xs text-amber-700">No explanation given.</p>
      )}
    </div>
  );
}
