import "server-only";
import { db } from "@/lib/db";
import type { AnswerKey } from "./answer";
import { questionToRaw } from "./to-raw";
import type { DisplayStatus } from "./status";
import type { Prisma } from "@/generated/prisma/client";

export function statusWhere(status: DisplayStatus | undefined, now = new Date()): Prisma.QuestionWhereInput {
  switch (status) {
    case "LIVE": return { retiredAt: null, publishedVersionId: { not: null }, releaseAt: { lte: now } };
    case "SCHEDULED": return { retiredAt: null, publishedVersionId: { not: null }, releaseAt: { gt: now } };
    case "APPROVED_UNSCHEDULED": return { retiredAt: null, publishedVersionId: { not: null }, releaseAt: null };
    case "IN_REVIEW": return { retiredAt: null, versions: { some: { status: "IN_REVIEW" } } };
    case "DRAFT": return { retiredAt: null, versions: { some: { status: "DRAFT" } } };
    case "REJECTED": return { retiredAt: null, versions: { some: { status: "REJECTED" } } };
    case "RETIRED": return { retiredAt: { not: null } };
    default: return {};
  }
}

export const questionDetailInclude = {
  versions: {
    orderBy: { versionNumber: "desc" },
    include: { options: { orderBy: { sortOrder: "asc" } }, answerKeys: { where: { isCurrent: true } }, author: { select: { name: true, email: true } } },
  },
  topicMaps: { include: { topic: { include: { subject: true } }, subtopic: true, concept: true } },
  examMaps: { include: { exam: true, stage: true } },
  source: true,
  batch: { select: { id: true, name: true } },
  reviews: { orderBy: { createdAt: "desc" }, include: { reviewer: { select: { name: true, email: true } }, version: { select: { versionNumber: true } } } },
} satisfies Prisma.QuestionInclude;

export async function loadQuestion(id: string) {
  return db.question.findUnique({ where: { id }, include: questionDetailInclude });
}

export function rawFromLoaded(q: NonNullable<Awaited<ReturnType<typeof loadQuestion>>>) {
  const v = q.versions[0];
  const tm = q.topicMaps[0];
  return questionToRaw({
    code: q.code,
    type: q.type,
    language: q.language,
    version: { ...v, answer: (v.answerKeys[0]?.correct as AnswerKey) ?? null },
    exams: q.examMaps.map((m) => ({ code: m.exam.code, stage: m.stage?.code ?? null })),
    topic: tm ? { subject: tm.topic.subject.name, topic: tm.topic.name, subtopic: tm.subtopic?.name ?? null, concept: tm.concept?.name ?? null } : null,
    source: q.source,
  });
}

export async function editorOptions() {
  const [stages, exams, subjects, topics] = await Promise.all([
    db.examStage.findMany({ include: { examVersion: { include: { exam: true } } } }),
    db.exam.findMany({ select: { code: true } }),
    db.subject.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
    db.topic.findMany({ select: { name: true }, orderBy: { name: "asc" } }),
  ]);
  return {
    examOptions: [...new Set([...exams.map((e) => e.code), ...stages.map((s) => `${s.examVersion.exam.code}/${s.code}`)])].sort(),
    subjectOptions: subjects.map((s) => s.name),
    topicOptions: [...new Set(topics.map((t) => t.name))],
  };
}
