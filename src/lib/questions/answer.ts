import type { QuestionType } from "@/generated/prisma/enums";

export type AnswerKey =
  | { options: string[] }
  | { value: number; tolerance: number }
  | { accepted: string[] };

export type OptionInput = { label: string; content: string };

/**
 * Turns the "answer" cell (plus tolerance) into a structured answer key for the given type.
 * Returns an error message when the answer does not fit the question.
 */
export function parseAnswer(
  type: QuestionType,
  answerRaw: string,
  options: OptionInput[],
  toleranceRaw?: string,
): { key: AnswerKey } | { error: string } {
  const answer = answerRaw.trim();
  if (!answer) return { error: "Correct answer is missing." };
  const labels = options.map((o) => o.label);

  switch (type) {
    case "SINGLE_CHOICE":
    case "ASSERTION_REASON":
    case "TRUE_FALSE": {
      let letter = answer.toUpperCase();
      if (type === "TRUE_FALSE") {
        const idx = options.findIndex((o) => o.content.trim().toLowerCase() === answer.toLowerCase());
        if (idx >= 0) letter = options[idx].label;
      }
      if (!/^[A-E]$/.test(letter)) return { error: `Answer must be one option letter (A–E), got "${answer}".` };
      if (!labels.includes(letter)) return { error: `Answer ${letter} has no option text.` };
      return { key: { options: [letter] } };
    }
    case "MULTIPLE_CHOICE": {
      const letters = [...new Set(answer.toUpperCase().split(/[\s,;/&]+/).filter(Boolean))].sort();
      if (letters.length === 0) return { error: "Correct answer is missing." };
      const bad = letters.filter((l) => !/^[A-E]$/.test(l));
      if (bad.length) return { error: `Answer must be option letters like "A,C", got "${answer}".` };
      const missing = letters.filter((l) => !labels.includes(l));
      if (missing.length) return { error: `Answer ${missing.join(", ")} has no option text.` };
      return { key: { options: letters } };
    }
    case "NUMERICAL": {
      const value = Number(answer.replace(/,/g, ""));
      if (!Number.isFinite(value)) return { error: `Numerical answer must be a number, got "${answer}".` };
      const tolerance = toleranceRaw?.trim() ? Number(toleranceRaw) : 0;
      if (!Number.isFinite(tolerance) || tolerance < 0) return { error: "Tolerance must be zero or a positive number." };
      return { key: { value, tolerance } };
    }
    case "FILL_BLANK": {
      const accepted = answer.split("|").map((a) => a.trim()).filter(Boolean);
      if (!accepted.length) return { error: "Give at least one accepted answer (separate alternatives with |)." };
      return { key: { accepted } };
    }
  }
}

export function describeAnswer(type: QuestionType, key: AnswerKey): string {
  if ("options" in key) return key.options.join(", ");
  if ("value" in key) return key.tolerance ? `${key.value} (± ${key.tolerance})` : String(key.value);
  return key.accepted.join(" | ");
}

/** Option rules per type. Returns error or null. */
export function checkOptions(type: QuestionType, options: OptionInput[]): string | null {
  const n = options.length;
  switch (type) {
    case "SINGLE_CHOICE":
    case "MULTIPLE_CHOICE":
      return n < 2 ? "Choice questions need at least two options." : null;
    case "ASSERTION_REASON":
      return n < 2 ? "Assertion–Reason questions need their options (usually four)." : null;
    case "TRUE_FALSE":
      return n !== 2 ? "True/False questions have exactly two options." : null;
    case "NUMERICAL":
    case "FILL_BLANK":
      return n > 0 ? "This question type should not have options; leave option columns empty." : null;
  }
}
