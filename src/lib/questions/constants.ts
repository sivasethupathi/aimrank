import type { Difficulty, QuestionType, SourceType } from "@/generated/prisma/enums";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Single choice (MCQ)",
  MULTIPLE_CHOICE: "Multiple choice (more than one answer)",
  TRUE_FALSE: "True / False",
  ASSERTION_REASON: "Assertion and Reason",
  NUMERICAL: "Numerical answer",
  FILL_BLANK: "Fill in the blank",
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: "Easy",
  MODERATE: "Moderate",
  DIFFICULT: "Difficult",
  VERY_DIFFICULT: "Very difficult",
};

export const SOURCE_LABELS: Record<SourceType, string> = {
  ORIGINAL: "Original",
  PREVIOUS_YEAR: "Previous year paper",
  LICENSED: "Licensed",
  AI_GENERATED: "AI generated",
};

export const LANGUAGES: Record<string, string> = {
  en: "English",
  ta: "Tamil",
  hi: "Hindi",
  te: "Telugu",
  kn: "Kannada",
  ml: "Malayalam",
  mr: "Marathi",
  bn: "Bengali",
  gu: "Gujarati",
};

export const OPTION_LABELS = ["A", "B", "C", "D", "E"] as const;

export const CHOICE_TYPES: QuestionType[] = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "ASSERTION_REASON"];
