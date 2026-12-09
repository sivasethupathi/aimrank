/** Columns of the question upload template, in order. Header matching ignores case, spaces and punctuation. */
export const TEMPLATE_COLUMNS = [
  { key: "question_code", label: "question_code", help: "Leave empty for a new question. Put an existing code (e.g. Q-000123) to update that question as a new version.", example: "" },
  { key: "exam", label: "exam", help: "Exam code, optionally with stage: TNPSC-G1/PRELIMS. Several exams separated by ;", example: "TNPSC-G1/PRELIMS" },
  { key: "subject", label: "subject", help: "Subject name, e.g. Indian Polity", example: "Indian Polity" },
  { key: "topic", label: "topic", help: "Topic name within the subject", example: "Fundamental Rights" },
  { key: "subtopic", label: "subtopic", help: "Optional", example: "" },
  { key: "concept", label: "concept", help: "Optional, the specific idea tested", example: "Article 21" },
  { key: "question_type", label: "question_type", help: "single, multiple, truefalse, assertion, numerical, fill", example: "single" },
  { key: "language", label: "language", help: "en, ta, hi … (default en)", example: "en" },
  { key: "difficulty", label: "difficulty", help: "easy, moderate, difficult, very difficult (default moderate)", example: "moderate" },
  { key: "question", label: "question", help: "The question text", example: "Which Article of the Constitution guarantees the right to life and personal liberty?" },
  { key: "option_a", label: "option_a", help: "Option A", example: "Article 14" },
  { key: "option_b", label: "option_b", help: "Option B", example: "Article 19" },
  { key: "option_c", label: "option_c", help: "Option C", example: "Article 21" },
  { key: "option_d", label: "option_d", help: "Option D", example: "Article 32" },
  { key: "option_e", label: "option_e", help: "Option E (optional)", example: "" },
  { key: "answer", label: "answer", help: "Letter (C), letters for multiple (A,C), a number, or accepted words separated by |", example: "C" },
  { key: "tolerance", label: "tolerance", help: "Numerical only: allowed difference, e.g. 0.01", example: "" },
  { key: "marks", label: "marks", help: "Default 1", example: "1" },
  { key: "negative_marks", label: "negative_marks", help: "Penalty for a wrong answer, e.g. 0.25 (default 0)", example: "0.33" },
  { key: "explanation", label: "explanation", help: "Shown after the candidate answers", example: "Article 21 protects life and personal liberty." },
  { key: "source_type", label: "source_type", help: "original, previous_year, licensed (default original)", example: "original" },
  { key: "source_exam", label: "source_exam", help: "Previous-year paper name, if any", example: "" },
  { key: "source_year", label: "source_year", help: "Year of that paper", example: "" },
  { key: "image_url", label: "image_url", help: "Optional link to an image shown with the question", example: "" },
] as const;

export type ColumnKey = (typeof TEMPLATE_COLUMNS)[number]["key"];
export type RawRow = Partial<Record<ColumnKey, string>>;

export const REQUIRED_HEADERS: ColumnKey[] = ["exam", "subject", "topic", "question_type", "question", "answer"];

export function normaliseHeader(h: string): string {
  return h.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}
