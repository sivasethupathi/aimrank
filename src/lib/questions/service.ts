import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Prisma } from "@/generated/prisma/client";
import type { AdminRole, QuestionOrigin } from "@/generated/prisma/enums";
import type { NormalisedRow, ValidationContext } from "./import/validate";

type Tx = Prisma.TransactionClient;

// ───────────── Lookups for validation ─────────────

export async function buildValidationContext(createMissingTopics: boolean): Promise<ValidationContext> {
  const [exams, subjects, questions] = await Promise.all([
    db.exam.findMany({
      include: { versions: { where: { status: { not: "RETIRED" } }, include: { stages: true }, orderBy: { createdAt: "asc" } } },
    }),
    db.subject.findMany({ include: { topics: { include: { subtopics: true, concepts: true } } } }),
    db.question.findMany({
      // Every version counts for duplicate checks: the live wording and any pending edit.
      select: { id: true, code: true, type: true, versions: { select: { contentHash: true } } },
    }),
  ]);
  return {
    createMissingTopics,
    exams: new Map(
      exams.map((e) => {
        // Later versions win when two versions share a stage code.
        const stages = new Map<string, string>();
        for (const v of e.versions) for (const s of v.stages) stages.set(s.code.toUpperCase(), s.id);
        return [e.code.toUpperCase(), { id: e.id, code: e.code, stages }];
      }),
    ),
    subjects: new Map(
      subjects.map((s) => [
        s.name.toLowerCase(),
        {
          id: s.id,
          name: s.name,
          topics: new Map(
            s.topics.map((t) => [
              t.name.toLowerCase(),
              {
                id: t.id,
                subtopics: new Map(t.subtopics.map((st) => [st.name.toLowerCase(), st.id])),
                concepts: new Map(t.concepts.map((c) => [c.name.toLowerCase(), c.id])),
              },
            ]),
          ),
        },
      ]),
    ),
    existingCodes: new Map(questions.map((q) => [q.code.toUpperCase(), { id: q.id, type: q.type }])),
    existingHashes: new Map(questions.flatMap((q) => q.versions.map((v) => [v.contentHash, q.code] as const))),
  };
}

// ───────────── Syllabus helpers ─────────────

async function findOrCreate<T extends { id: string }>(find: () => Promise<T | null>, create: () => Promise<T>): Promise<T> {
  return (await find()) ?? (await create());
}

/** Resolves subject/topic/subtopic/concept by name (case-insensitive), creating missing ones. */
export async function ensureSyllabusPath(tx: Tx, subject: string, topic: string, subtopic: string | null, concept: string | null) {
  const s = await findOrCreate(
    () => tx.subject.findFirst({ where: { name: { equals: subject, mode: "insensitive" } } }),
    () => tx.subject.create({ data: { name: subject } }),
  );
  const t = await findOrCreate(
    () => tx.topic.findFirst({ where: { subjectId: s.id, name: { equals: topic, mode: "insensitive" } } }),
    () => tx.topic.create({ data: { subjectId: s.id, name: topic } }),
  );
  const st = subtopic
    ? await findOrCreate(
        () => tx.subtopic.findFirst({ where: { topicId: t.id, name: { equals: subtopic, mode: "insensitive" } } }),
        () => tx.subtopic.create({ data: { topicId: t.id, name: subtopic } }),
      )
    : null;
  const c = concept
    ? await findOrCreate(
        () => tx.concept.findFirst({ where: { topicId: t.id, name: { equals: concept, mode: "insensitive" } } }),
        () => tx.concept.create({ data: { topicId: t.id, subtopicId: st?.id ?? null, name: concept } }),
      )
    : null;
  return { subjectId: s.id, topicId: t.id, subtopicId: st?.id ?? null, conceptId: c?.id ?? null };
}

async function nextQuestionCode(tx: Tx): Promise<string> {
  const [{ n }] = await tx.$queryRaw<{ n: bigint }[]>`SELECT nextval('question_code_seq') AS n`;
  return `Q-${n.toString().padStart(6, "0")}`;
}

// ───────────── Writing questions ─────────────

function versionData(row: NormalisedRow) {
  return {
    stem: row.stem,
    difficulty: row.difficulty,
    marks: row.marks,
    negativeMarks: row.negativeMarks,
    explanation: row.explanation,
    imageUrl: row.imageUrl,
    contentHash: row.contentHash,
  };
}

async function replaceMappings(tx: Tx, questionId: string, row: NormalisedRow) {
  const path = await ensureSyllabusPath(tx, row.subject, row.topic, row.subtopic, row.concept);
  await tx.questionTopicMap.deleteMany({ where: { questionId } });
  await tx.questionTopicMap.create({
    data: { questionId, topicId: path.topicId, subtopicId: path.subtopicId, conceptId: path.conceptId },
  });
  await tx.questionExamMap.deleteMany({ where: { questionId } });
  await tx.questionExamMap.createMany({
    data: row.exams.map((e) => ({ questionId, examId: e.examId, stageId: e.stageId })),
  });
  await tx.questionSource.upsert({
    where: { questionId },
    create: { questionId, sourceType: row.sourceType, examName: row.sourceExam, year: row.sourceYear },
    update: { sourceType: row.sourceType, examName: row.sourceExam, year: row.sourceYear },
  });
}

async function writeVersionContent(tx: Tx, versionId: string, row: NormalisedRow) {
  await tx.questionOption.deleteMany({ where: { versionId } });
  if (row.options.length) {
    await tx.questionOption.createMany({
      data: row.options.map((o, i) => ({ versionId, label: o.label, content: o.content, sortOrder: i })),
    });
  }
  await tx.questionAnswerKey.deleteMany({ where: { versionId } });
  await tx.questionAnswerKey.create({ data: { versionId, keyVersion: 1, correct: row.answer as Prisma.InputJsonValue } });
}

export async function createQuestion(
  tx: Tx,
  row: NormalisedRow,
  opts: { authorId: string; batchId?: string | null; origin: QuestionOrigin },
) {
  const code = await nextQuestionCode(tx);
  const q = await tx.question.create({
    data: { code, type: row.type, language: row.language, origin: opts.origin, batchId: opts.batchId ?? null },
  });
  const v = await tx.questionVersion.create({
    data: { questionId: q.id, versionNumber: 1, authorId: opts.authorId, ...versionData(row) },
  });
  await writeVersionContent(tx, v.id, row);
  await replaceMappings(tx, q.id, row);
  return { id: q.id, code };
}

/**
 * Saves new content for an existing question.
 * A version that was never approved is edited in place; an approved/published version is never
 * changed: a new version is created and must be reviewed before it replaces the live one.
 */
export async function saveNewContent(
  tx: Tx,
  questionId: string,
  row: NormalisedRow,
  opts: { authorId: string; batchId?: string | null; changeNote?: string },
) {
  const latest = await tx.questionVersion.findFirstOrThrow({ where: { questionId }, orderBy: { versionNumber: "desc" } });
  let versionId: string;
  if (latest.status === "DRAFT" || latest.status === "REJECTED" || latest.status === "IN_REVIEW") {
    await tx.questionVersion.update({
      where: { id: latest.id },
      data: { ...versionData(row), status: "DRAFT", authorId: opts.authorId, changeNote: opts.changeNote ?? latest.changeNote },
    });
    versionId = latest.id;
  } else {
    const v = await tx.questionVersion.create({
      data: {
        questionId,
        versionNumber: latest.versionNumber + 1,
        authorId: opts.authorId,
        changeNote: opts.changeNote ?? null,
        ...versionData(row),
      },
    });
    versionId = v.id;
  }
  await writeVersionContent(tx, versionId, row);
  await replaceMappings(tx, questionId, row);
  await tx.question.update({
    where: { id: questionId },
    data: { language: row.language, ...(opts.batchId ? { batchId: opts.batchId } : {}) },
  });
  return versionId;
}

// ───────────── Workflow ─────────────

export async function submitForReview(questionIds: string[], actorId: string) {
  return db.$transaction(async (tx) => {
    const versions = await tx.questionVersion.findMany({
      where: { questionId: { in: questionIds }, status: { in: ["DRAFT", "REJECTED"] } },
      select: { id: true, questionId: true, versionNumber: true, question: { select: { versions: { select: { versionNumber: true } } } } },
    });
    // Only the latest version of each question can be submitted.
    const latest = versions.filter((v) => v.versionNumber === Math.max(...v.question.versions.map((x) => x.versionNumber)));
    await tx.questionVersion.updateMany({ where: { id: { in: latest.map((v) => v.id) } }, data: { status: "IN_REVIEW" } });
    await audit(tx, { actorId, action: "question.submit", entityType: "question", summary: `Submitted ${latest.length} question(s) for review`, after: { questionIds: latest.map((v) => v.questionId) } });
    return latest.length;
  });
}

export class WorkflowError extends Error {}

export async function reviewVersions(
  versionIds: string[],
  decision: "APPROVED" | "REJECTED",
  notes: string | null,
  actor: { id: string; roles: AdminRole[] },
) {
  return db.$transaction(async (tx) => {
    const versions = await tx.questionVersion.findMany({
      where: { id: { in: versionIds }, status: "IN_REVIEW" },
      include: { question: { include: { batch: true } } },
    });
    const isSuper = actor.roles.includes("SUPER_ADMIN");
    let done = 0;
    let selfApproved = 0;
    for (const v of versions) {
      if (decision === "APPROVED" && v.authorId === actor.id) {
        if (!isSuper) throw new WorkflowError(`You wrote or uploaded ${v.question.code}; another reviewer must approve it.`);
        selfApproved++;
      }
      await tx.questionReview.create({
        data: { questionId: v.questionId, versionId: v.id, reviewerId: actor.id, decision, notes },
      });
      if (decision === "REJECTED") {
        await tx.questionVersion.update({ where: { id: v.id }, data: { status: "REJECTED" } });
      } else {
        if (v.question.publishedVersionId) {
          await tx.questionVersion.update({ where: { id: v.question.publishedVersionId }, data: { status: "SUPERSEDED" } });
        }
        await tx.questionVersion.update({ where: { id: v.id }, data: { status: "APPROVED" } });
        await tx.question.update({
          where: { id: v.questionId },
          data: {
            publishedVersionId: v.id,
            // Keep an existing schedule; otherwise inherit the batch's scheduled release.
            releaseAt: v.question.releaseAt ?? v.question.batch?.releaseAt ?? null,
          },
        });
      }
      done++;
    }
    await audit(tx, {
      actorId: actor.id,
      action: decision === "APPROVED" ? "question.approve" : "question.reject",
      entityType: "question",
      summary: `${decision === "APPROVED" ? "Approved" : "Rejected"} ${done} question(s)${selfApproved ? ` (${selfApproved} self-approved by super admin)` : ""}`,
      after: { versionIds: versions.map((v) => v.id), notes },
    });
    return done;
  });
}

/** Sets when a batch's approved questions go live. Questions already live stay live. */
export async function scheduleBatch(batchId: string, releaseAt: Date, actorId: string) {
  return db.$transaction(async (tx) => {
    const now = new Date();
    const before = await tx.importBatch.findUniqueOrThrow({ where: { id: batchId } });
    await tx.importBatch.update({ where: { id: batchId }, data: { releaseAt } });
    const res = await tx.question.updateMany({
      where: {
        batchId,
        publishedVersionId: { not: null },
        retiredAt: null,
        OR: [{ releaseAt: null }, { releaseAt: { gt: now } }],
      },
      data: { releaseAt },
    });
    await audit(tx, {
      actorId,
      action: "batch.schedule",
      entityType: "import_batch",
      entityId: batchId,
      summary: `Scheduled ${res.count} approved question(s) for ${releaseAt.toISOString()}`,
      before: { releaseAt: before.releaseAt },
      after: { releaseAt },
    });
    return res.count;
  });
}

export async function setQuestionRelease(questionId: string, releaseAt: Date | null, actorId: string) {
  return db.$transaction(async (tx) => {
    const q = await tx.question.findUniqueOrThrow({ where: { id: questionId } });
    if (!q.publishedVersionId) throw new WorkflowError("Only approved questions can be scheduled.");
    await tx.question.update({ where: { id: questionId }, data: { releaseAt } });
    await audit(tx, { actorId, action: "question.schedule", entityType: "question", entityId: questionId, summary: `${q.code} release set to ${releaseAt?.toISOString() ?? "none"}`, before: { releaseAt: q.releaseAt }, after: { releaseAt } });
  });
}

export async function setRetired(questionId: string, retired: boolean, actorId: string) {
  return db.$transaction(async (tx) => {
    const q = await tx.question.update({ where: { id: questionId }, data: { retiredAt: retired ? new Date() : null } });
    await audit(tx, { actorId, action: retired ? "question.retire" : "question.restore", entityType: "question", entityId: questionId, summary: `${retired ? "Retired" : "Restored"} ${q.code}` });
  });
}
