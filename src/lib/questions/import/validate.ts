import type { Difficulty, QuestionType, SourceType } from "@/generated/prisma/enums";
import { checkOptions, parseAnswer, type AnswerKey } from "../answer";
import { OPTION_LABELS, LANGUAGES } from "../constants";
import { normaliseForHash } from "../status";
import type { RawRow } from "./columns";

/** Lookups the validator needs; built from the database by the caller. Keys are lower-cased. */
export type ValidationContext = {
  exams: Map<string, { id: string; code: string; stages: Map<string, string> }>; // key: exam code upper-case; stages: stage code upper-case → id
  subjects: Map<string, { id: string; name: string; topics: Map<string, { id: string; subtopics: Map<string, string>; concepts: Map<string, string> }> }>;
  existingCodes: Map<string, { id: string; type: QuestionType }>; // key: code upper-case
  existingHashes: Map<string, string>; // contentHash → question code (latest version of each question)
  createMissingTopics: boolean;
};

export type NormalisedRow = {
  code: string | null;
  exams: { examId: string; examCode: string; stageId: string | null; stageCode: string | null }[];
  subject: string;
  topic: string;
  subtopic: string | null;
  concept: string | null;
  type: QuestionType;
  language: string;
  difficulty: Difficulty;
  stem: string;
  options: { label: string; content: string }[];
  answer: AnswerKey;
  marks: number;
  negativeMarks: number;
  explanation: string | null;
  sourceType: SourceType;
  sourceExam: string | null;
  sourceYear: number | null;
  imageUrl: string | null;
  contentHash: string;
};

export type RowResult = {
  rowNumber: number;
  action: "CREATE" | "UPDATE" | "ERROR";
  data: NormalisedRow | null;
  raw: RawRow;
  errors: string[];
  warnings: string[];
};

const TYPE_ALIASES: Record<string, QuestionType> = {
  single: "SINGLE_CHOICE", single_choice: "SINGLE_CHOICE", mcq: "SINGLE_CHOICE", scq: "SINGLE_CHOICE",
  multiple: "MULTIPLE_CHOICE", multiple_choice: "MULTIPLE_CHOICE", multi: "MULTIPLE_CHOICE", msq: "MULTIPLE_CHOICE",
  truefalse: "TRUE_FALSE", true_false: "TRUE_FALSE", tf: "TRUE_FALSE",
  assertion: "ASSERTION_REASON", assertion_reason: "ASSERTION_REASON", ar: "ASSERTION_REASON",
  numerical: "NUMERICAL", numeric: "NUMERICAL", integer: "NUMERICAL", number: "NUMERICAL",
  fill: "FILL_BLANK", fill_blank: "FILL_BLANK", fill_in_the_blank: "FILL_BLANK", fill_in_the_blanks: "FILL_BLANK",
};

const DIFFICULTY_ALIASES: Record<string, Difficulty> = {
  easy: "EASY", moderate: "MODERATE", medium: "MODERATE", difficult: "DIFFICULT", hard: "DIFFICULT",
  very_difficult: "VERY_DIFFICULT", very_hard: "VERY_DIFFICULT",
};

const SOURCE_ALIASES: Record<string, SourceType> = {
  original: "ORIGINAL", previous_year: "PREVIOUS_YEAR", pyq: "PREVIOUS_YEAR", licensed: "LICENSED",
};

const LANGUAGE_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(LANGUAGES).map(([code, name]) => [name.toLowerCase(), code]),
);

const key = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const clean = (s: string | undefined) => (s ?? "").replace(/\r\n/g, "\n").trim();

function parseNumber(raw: string | undefined, fallback: number, label: string, errors: string[]): number {
  const s = clean(raw);
  if (!s) return fallback;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) {
    errors.push(`${label} must be zero or a positive number, got "${s}".`);
    return fallback;
  }
  return n;
}

/** Validates every row. Pure: no database access, so it is unit-tested directly. */
export function validateRows(rows: { rowNumber: number; raw: RawRow }[], ctx: ValidationContext): RowResult[] {
  const seenHashes = new Map<string, number>();
  const seenCodes = new Map<string, number>();
  return rows.map(({ rowNumber, raw }) => {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Update or create
    const codeRaw = clean(raw.question_code).toUpperCase();
    let code: string | null = null;
    let existing: { id: string; type: QuestionType } | undefined;
    if (codeRaw) {
      existing = ctx.existingCodes.get(codeRaw);
      if (!existing) errors.push(`Question code ${codeRaw} does not exist. Leave question_code empty to add a new question.`);
      else code = codeRaw;
      const prev = seenCodes.get(codeRaw);
      if (prev) errors.push(`Question code ${codeRaw} also appears in row ${prev}.`);
      else seenCodes.set(codeRaw, rowNumber);
    }

    // Type
    const typeRaw = clean(raw.question_type);
    const type = TYPE_ALIASES[key(typeRaw)] ?? (typeRaw.toUpperCase() as QuestionType);
    const validType = Object.values(TYPE_ALIASES).includes(type);
    if (!typeRaw) errors.push("question_type is missing.");
    else if (!validType) errors.push(`Unknown question_type "${typeRaw}". Use single, multiple, truefalse, assertion, numerical or fill.`);
    if (existing && validType && existing.type !== type) {
      errors.push(`Question ${code} is ${existing.type}; the type of an existing question cannot change.`);
    }

    // Exams
    const exams: NormalisedRow["exams"] = [];
    const examCell = clean(raw.exam);
    if (!examCell) errors.push("exam is missing.");
    for (const part of examCell.split(/[;\n]+/).map((p) => p.trim()).filter(Boolean)) {
      const [examCodeRaw, stageCodeRaw] = part.split("/").map((p) => p.trim().toUpperCase());
      const exam = ctx.exams.get(examCodeRaw);
      if (!exam) {
        errors.push(`Exam "${examCodeRaw}" is not set up. Add it under Admin → Exams first.`);
        continue;
      }
      let stageId: string | null = null;
      if (stageCodeRaw) {
        stageId = exam.stages.get(stageCodeRaw) ?? null;
        if (!stageId) errors.push(`Exam ${exam.code} has no stage "${stageCodeRaw}".`);
      }
      if (!exams.some((e) => e.examId === exam.id)) {
        exams.push({ examId: exam.id, examCode: exam.code, stageId, stageCode: stageCodeRaw || null });
      }
    }

    // Syllabus placement
    const subject = clean(raw.subject);
    const topic = clean(raw.topic);
    const subtopic = clean(raw.subtopic) || null;
    const concept = clean(raw.concept) || null;
    if (!subject) errors.push("subject is missing.");
    if (!topic) errors.push("topic is missing.");
    if (subject && topic) {
      const s = ctx.subjects.get(subject.toLowerCase());
      const t = s?.topics.get(topic.toLowerCase());
      if (!s || !t) {
        const what = !s ? `Subject "${subject}"` : `Topic "${topic}" under ${s.name}`;
        if (ctx.createMissingTopics) warnings.push(`${what} is new and will be created.`);
        else errors.push(`${what} is not in the syllabus. Add it first, or tick "create missing subjects and topics".`);
      } else {
        if (subtopic && !t.subtopics.has(subtopic.toLowerCase())) {
          if (ctx.createMissingTopics) warnings.push(`Subtopic "${subtopic}" will be created.`);
          else errors.push(`Subtopic "${subtopic}" is not under ${topic}.`);
        }
        if (concept && !t.concepts.has(concept.toLowerCase())) {
          if (ctx.createMissingTopics) warnings.push(`Concept "${concept}" will be created.`);
          else errors.push(`Concept "${concept}" is not under ${topic}.`);
        }
      }
    }

    // Content
    const stem = clean(raw.question);
    if (!stem) errors.push("question text is missing.");
    else if (stem.length > 8000) errors.push("question text is longer than 8000 characters.");

    let options = OPTION_LABELS.map((label) => ({
      label,
      content: clean(raw[`option_${label.toLowerCase()}` as keyof RawRow]),
    })).filter((o) => o.content);
    // A gap (e.g. A, B, D filled but C empty) usually means a mistake.
    const lastFilled = OPTION_LABELS.findLastIndex((l) => clean(raw[`option_${l.toLowerCase()}` as keyof RawRow]));
    if (lastFilled >= 0 && options.length !== lastFilled + 1) errors.push("Options have a gap; fill them in order starting from option_a.");
    if (validType && type === "TRUE_FALSE" && options.length === 0) {
      options = [{ label: "A", content: "True" }, { label: "B", content: "False" }];
    }

    let answer: AnswerKey | null = null;
    if (validType) {
      const optErr = checkOptions(type, options);
      if (optErr) errors.push(optErr);
      const parsed = parseAnswer(type, clean(raw.answer), options, raw.tolerance);
      if ("error" in parsed) errors.push(parsed.error);
      else answer = parsed.key;
    }

    const langRaw = clean(raw.language).toLowerCase();
    const language = !langRaw ? "en" : LANGUAGES[langRaw] ? langRaw : LANGUAGE_NAMES[langRaw];
    if (!language) errors.push(`Unknown language "${raw.language}". Use a code like en or ta.`);

    const diffRaw = clean(raw.difficulty);
    const difficulty = diffRaw ? DIFFICULTY_ALIASES[key(diffRaw)] : "MODERATE";
    if (!difficulty) errors.push(`Unknown difficulty "${diffRaw}". Use easy, moderate, difficult or very difficult.`);

    const marks = parseNumber(raw.marks, 1, "marks", errors);
    const negativeMarks = parseNumber(raw.negative_marks, 0, "negative_marks", errors);
    if (marks === 0) errors.push("marks cannot be 0.");
    if (negativeMarks > marks) warnings.push("negative_marks is larger than marks; please double-check.");

    const srcRaw = clean(raw.source_type);
    const sourceType = srcRaw ? SOURCE_ALIASES[key(srcRaw)] : "ORIGINAL";
    if (!sourceType) errors.push(`Unknown source_type "${srcRaw}". Use original, previous_year or licensed.`);
    const sourceExam = clean(raw.source_exam) || null;
    const yearRaw = clean(raw.source_year);
    const sourceYear = yearRaw ? Number(yearRaw) : null;
    if (yearRaw && (!Number.isInteger(sourceYear) || sourceYear! < 1950 || sourceYear! > 2100)) errors.push(`source_year "${yearRaw}" is not a valid year.`);
    if (sourceType === "PREVIOUS_YEAR" && !sourceExam) warnings.push("Previous-year question without source_exam; add the paper name for clarity.");

    const imageUrl = clean(raw.image_url) || null;
    if (imageUrl && !/^https:\/\/\S+$/.test(imageUrl)) errors.push("image_url must be a full https:// link.");

    const explanation = clean(raw.explanation) || null;
    if (!explanation) warnings.push("No explanation; candidates learn more when one is given.");

    // Duplicates
    const contentHash = normaliseForHash(stem, options.map((o) => o.content));
    if (stem) {
      const prevRow = seenHashes.get(contentHash);
      if (prevRow) errors.push(`Same question as row ${prevRow}.`);
      else seenHashes.set(contentHash, rowNumber);
      const dbCode = ctx.existingHashes.get(contentHash);
      if (dbCode && dbCode !== code) errors.push(`This question already exists in the bank as ${dbCode}. To change it, put ${dbCode} in question_code.`);
    }

    if (errors.length || !answer) {
      return { rowNumber, action: "ERROR", data: null, raw, errors, warnings };
    }
    return {
      rowNumber,
      action: existing ? "UPDATE" : "CREATE",
      raw,
      errors,
      warnings,
      data: {
        code, exams, subject, topic, subtopic, concept, type, language: language!, difficulty: difficulty!,
        stem, options, answer, marks, negativeMarks, explanation, sourceType: sourceType!, sourceExam,
        sourceYear, imageUrl, contentHash,
      },
    };
  });
}
