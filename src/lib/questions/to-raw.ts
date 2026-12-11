import type { QuestionType, Difficulty, SourceType } from "@/generated/prisma/enums";
import type { AnswerKey } from "./answer";
import type { RawRow } from "./import/columns";

const TYPE_ALIAS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "single", MULTIPLE_CHOICE: "multiple", TRUE_FALSE: "truefalse",
  ASSERTION_REASON: "assertion", NUMERICAL: "numerical", FILL_BLANK: "fill",
};
const DIFF_ALIAS: Record<Difficulty, string> = { EASY: "easy", MODERATE: "moderate", DIFFICULT: "difficult", VERY_DIFFICULT: "very difficult" };
const SRC_ALIAS: Record<SourceType, string> = { ORIGINAL: "original", PREVIOUS_YEAR: "previous_year", LICENSED: "licensed", AI_GENERATED: "original" };

/** Turns a stored question back into template fields, for the editor (and future Excel export). */
export function questionToRaw(q: {
  code: string;
  type: QuestionType;
  language: string;
  version: {
    stem: string; difficulty: Difficulty; marks: { toString(): string }; negativeMarks: { toString(): string };
    explanation: string | null; imageUrl: string | null;
    options: { label: string; content: string }[]; answer: AnswerKey | null;
  };
  exams: { code: string; stage: string | null }[];
  topic: { subject: string; topic: string; subtopic: string | null; concept: string | null } | null;
  source: { sourceType: SourceType; examName: string | null; year: number | null } | null;
}): RawRow {
  const a = q.version.answer;
  const raw: RawRow = {
    question_code: q.code,
    exam: q.exams.map((e) => (e.stage ? `${e.code}/${e.stage}` : e.code)).join("; "),
    subject: q.topic?.subject,
    topic: q.topic?.topic,
    subtopic: q.topic?.subtopic ?? undefined,
    concept: q.topic?.concept ?? undefined,
    question_type: TYPE_ALIAS[q.type],
    language: q.language,
    difficulty: DIFF_ALIAS[q.version.difficulty],
    question: q.version.stem,
    answer: !a ? "" : "options" in a ? a.options.join(",") : "value" in a ? String(a.value) : a.accepted.join(" | "),
    tolerance: a && "tolerance" in a && a.tolerance ? String(a.tolerance) : undefined,
    marks: q.version.marks.toString(),
    negative_marks: q.version.negativeMarks.toString(),
    explanation: q.version.explanation ?? undefined,
    source_type: q.source ? SRC_ALIAS[q.source.sourceType] : undefined,
    source_exam: q.source?.examName ?? undefined,
    source_year: q.source?.year ? String(q.source.year) : undefined,
    image_url: q.version.imageUrl ?? undefined,
  };
  for (const o of q.version.options) raw[`option_${o.label.toLowerCase()}` as keyof RawRow] = o.content;
  return raw;
}
