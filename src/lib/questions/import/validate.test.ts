import { describe, expect, it } from "vitest";
import { validateRows, type ValidationContext } from "./validate";
import { normaliseForHash } from "../status";

function ctx(over: Partial<ValidationContext> = {}): ValidationContext {
  return {
    createMissingTopics: false,
    exams: new Map([["TNPSC-G1", { id: "e1", code: "TNPSC-G1", stages: new Map([["PRELIMS", "s1"]]) }]]),
    subjects: new Map([
      ["indian polity", { id: "sub1", name: "Indian Polity", topics: new Map([["fundamental rights", { id: "t1", subtopics: new Map(), concepts: new Map([["article 21", "c1"]]) }]]) }],
    ]),
    existingCodes: new Map([["Q-000001", { id: "q1", type: "SINGLE_CHOICE" as const }]]),
    existingHashes: new Map(),
    ...over,
  };
}

const base = {
  exam: "TNPSC-G1/PRELIMS",
  subject: "Indian Polity",
  topic: "Fundamental Rights",
  concept: "Article 21",
  question_type: "single",
  question: "Which Article guarantees the right to life?",
  option_a: "Article 14",
  option_b: "Article 19",
  option_c: "Article 21",
  option_d: "Article 32",
  answer: "c",
  explanation: "Article 21.",
};

describe("validateRows", () => {
  it("accepts a valid single-choice row", () => {
    const [r] = validateRows([{ rowNumber: 2, raw: base }], ctx());
    expect(r.errors).toEqual([]);
    expect(r.action).toBe("CREATE");
    expect(r.data?.answer).toEqual({ options: ["C"] });
    expect(r.data?.exams).toEqual([{ examId: "e1", examCode: "TNPSC-G1", stageId: "s1", stageCode: "PRELIMS" }]);
    expect(r.data?.marks).toBe(1);
    expect(r.data?.difficulty).toBe("MODERATE");
  });

  it("reports unknown exam, stage and topic with helpful messages", () => {
    const [r] = validateRows([{ rowNumber: 3, raw: { ...base, exam: "IBPS-PO; TNPSC-G1/MAINS", topic: "Preamble" } }], ctx());
    expect(r.action).toBe("ERROR");
    expect(r.errors.join(" ")).toMatch(/IBPS-PO" is not set up/);
    expect(r.errors.join(" ")).toMatch(/no stage "MAINS"/);
    expect(r.errors.join(" ")).toMatch(/Topic "Preamble"/);
  });

  it("turns missing topics into warnings when auto-create is on", () => {
    const [r] = validateRows([{ rowNumber: 2, raw: { ...base, topic: "Preamble", concept: "" } }], ctx({ createMissingTopics: true }));
    expect(r.action).toBe("CREATE");
    expect(r.warnings.join(" ")).toMatch(/will be created/);
  });

  it("rejects an answer letter with no option", () => {
    const [r] = validateRows([{ rowNumber: 2, raw: { ...base, answer: "E" } }], ctx());
    expect(r.errors).toContain("Answer E has no option text.");
  });

  it("handles multiple choice, numerical, fill and true/false", () => {
    const rows = [
      { rowNumber: 2, raw: { ...base, question: "Pick two", question_type: "multiple", answer: "A, C" } },
      { rowNumber: 3, raw: { ...base, question: "2+2?", question_type: "numerical", option_a: "", option_b: "", option_c: "", option_d: "", answer: "4", tolerance: "0.5" } },
      { rowNumber: 4, raw: { ...base, question: "Capital of TN is ___", question_type: "fill", option_a: "", option_b: "", option_c: "", option_d: "", answer: "Chennai | Madras" } },
      { rowNumber: 5, raw: { ...base, question: "The sky is blue.", question_type: "tf", option_a: "", option_b: "", option_c: "", option_d: "", answer: "true" } },
    ];
    const res = validateRows(rows, ctx());
    expect(res.map((r) => r.errors)).toEqual([[], [], [], []]);
    expect(res[0].data?.answer).toEqual({ options: ["A", "C"] });
    expect(res[1].data?.answer).toEqual({ value: 4, tolerance: 0.5 });
    expect(res[2].data?.answer).toEqual({ accepted: ["Chennai", "Madras"] });
    expect(res[3].data?.answer).toEqual({ options: ["A"] });
    expect(res[3].data?.options.map((o) => o.content)).toEqual(["True", "False"]);
  });

  it("catches duplicates within the file and against the bank", () => {
    const hash = normaliseForHash(base.question, [base.option_a, base.option_b, base.option_c, base.option_d]);
    const res = validateRows(
      [
        { rowNumber: 2, raw: base },
        { rowNumber: 3, raw: { ...base, question: base.question.toUpperCase() + "  " } },
      ],
      ctx({ existingHashes: new Map([[hash, "Q-000009"]]) }),
    );
    expect(res[0].errors.join(" ")).toMatch(/already exists in the bank as Q-000009/);
    expect(res[1].errors.join(" ")).toMatch(/Same question as row 2/);
  });

  it("treats a known question_code as an update and blocks type changes", () => {
    const [ok] = validateRows([{ rowNumber: 2, raw: { ...base, question_code: "q-000001" } }], ctx());
    expect(ok.action).toBe("UPDATE");
    const [bad] = validateRows([{ rowNumber: 2, raw: { ...base, question_code: "Q-000001", question_type: "multiple", answer: "C" } }], ctx());
    expect(bad.errors.join(" ")).toMatch(/cannot change/);
    const [missing] = validateRows([{ rowNumber: 2, raw: { ...base, question_code: "Q-999" } }], ctx());
    expect(missing.errors.join(" ")).toMatch(/does not exist/);
  });

  it("flags option gaps, bad marks and bad language", () => {
    const [r] = validateRows([{ rowNumber: 2, raw: { ...base, option_c: "", answer: "B", marks: "-1", language: "klingon" } }], ctx());
    expect(r.errors.join(" ")).toMatch(/gap/);
    expect(r.errors.join(" ")).toMatch(/marks must be/);
    expect(r.errors.join(" ")).toMatch(/Unknown language/);
  });

  it("accepts language names", () => {
    const [r] = validateRows([{ rowNumber: 2, raw: { ...base, language: "Tamil" } }], ctx());
    expect(r.data?.language).toBe("ta");
  });
});
