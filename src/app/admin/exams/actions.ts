"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";

const code = z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{1,30}$/, "Codes use letters, numbers, - or _, like TNPSC-G1 or PRELIMS.");
const dateOrNull = z.string().trim().transform((s) => (s ? new Date(`${s}T00:00:00+05:30`) : null));

function fail(path: string, e: unknown): never {
  const msg = e instanceof z.ZodError ? e.issues[0].message : e instanceof Error && /Unique constraint/i.test(e.message) ? "That code or name is already used." : "Something went wrong.";
  redirectWith(path, { error: msg });
}

export async function createCategory(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const name = z.string().trim().min(2).max(60).safeParse(formData.get("name"));
  if (!name.success) redirectWith("/admin/exams", { error: "Enter a category name." });
  try {
    const c = await db.examCategory.create({ data: { name: name.data } });
    await audit(db, { actorId: user.id, action: "exam_category.create", entityType: "exam_category", entityId: c.id, summary: `Added category ${c.name}` });
  } catch (e) {
    fail("/admin/exams", e);
  }
  revalidatePath("/admin/exams");
  redirectWith("/admin/exams", { ok: "Category added." });
}

export async function createExam(formData: FormData) {
  const user = await requirePermission("exams.manage");
  let id: string;
  try {
    const d = z
      .object({ categoryId: z.string().min(1, "Choose a category."), code, name: z.string().trim().min(2, "Enter the exam name.").max(120), description: z.string().trim().max(500) })
      .parse({ categoryId: formData.get("categoryId"), code: formData.get("code"), name: formData.get("name"), description: formData.get("description") ?? "" });
    const exam = await db.exam.create({
      data: {
        categoryId: d.categoryId, code: d.code, name: d.name, description: d.description || null,
        // Every exam starts with one version so stages can be added straight away.
        versions: { create: { label: "Current pattern" } },
      },
    });
    id = exam.id;
    await audit(db, { actorId: user.id, action: "exam.create", entityType: "exam", entityId: exam.id, summary: `Added exam ${exam.code}`, after: d });
  } catch (e) {
    fail("/admin/exams", e);
  }
  redirectWith(`/admin/exams/${id}`, { ok: "Exam added. Now add its stages (e.g. PRELIMS, MAINS)." });
}

export async function updateExam(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const id = String(formData.get("id"));
  const path = `/admin/exams/${id}`;
  try {
    const d = z
      .object({ name: z.string().trim().min(2).max(120), description: z.string().trim().max(500), isActive: z.boolean() })
      .parse({ name: formData.get("name"), description: formData.get("description") ?? "", isActive: formData.get("isActive") === "on" });
    const before = await db.exam.findUniqueOrThrow({ where: { id } });
    await db.exam.update({ where: { id }, data: { name: d.name, description: d.description || null, isActive: d.isActive } });
    await audit(db, { actorId: user.id, action: "exam.update", entityType: "exam", entityId: id, summary: `Updated exam ${before.code}`, before: { name: before.name, isActive: before.isActive }, after: d });
  } catch (e) {
    fail(path, e);
  }
  redirectWith(path, { ok: "Saved." });
}

export async function createVersion(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const examId = String(formData.get("examId"));
  const path = `/admin/exams/${examId}`;
  try {
    const d = z.object({ label: z.string().trim().min(2).max(60), effectiveFrom: dateOrNull }).parse({ label: formData.get("label"), effectiveFrom: formData.get("effectiveFrom") ?? "" });
    const v = await db.examVersion.create({ data: { examId, label: d.label, effectiveFrom: d.effectiveFrom } });
    await audit(db, { actorId: user.id, action: "exam_version.create", entityType: "exam_version", entityId: v.id, summary: `Added exam version ${d.label}` });
  } catch (e) {
    fail(path, e);
  }
  redirectWith(path, { ok: "Exam version added." });
}

export async function setVersionStatus(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const id = String(formData.get("id"));
  const status = z.enum(["ACTIVE", "RETIRED"]).parse(formData.get("status"));
  const v = await db.examVersion.update({ where: { id }, data: { status, effectiveTo: status === "RETIRED" ? new Date() : null } });
  await audit(db, { actorId: user.id, action: "exam_version.status", entityType: "exam_version", entityId: id, summary: `Exam version ${v.label} → ${status}` });
  redirectWith(`/admin/exams/${v.examId}`, { ok: status === "RETIRED" ? "Version retired. Its history is kept." : "Version re-activated." });
}

export async function createStage(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const examId = String(formData.get("examId"));
  const path = `/admin/exams/${examId}`;
  try {
    const d = z
      .object({ examVersionId: z.string().min(1), code, name: z.string().trim().min(2).max(60) })
      .parse({ examVersionId: formData.get("examVersionId"), code: formData.get("code"), name: formData.get("name") });
    const count = await db.examStage.count({ where: { examVersionId: d.examVersionId } });
    const s = await db.examStage.create({
      data: { ...d, sortOrder: count, syllabusVersions: { create: { label: "Current syllabus" } } },
    });
    await audit(db, { actorId: user.id, action: "exam_stage.create", entityType: "exam_stage", entityId: s.id, summary: `Added stage ${d.code}` });
  } catch (e) {
    fail(path, e);
  }
  redirectWith(path, { ok: "Stage added." });
}

export async function createSyllabusVersion(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const examId = String(formData.get("examId"));
  const path = `/admin/exams/${examId}`;
  try {
    const d = z
      .object({ stageId: z.string().min(1), label: z.string().trim().min(2).max(60), effectiveFrom: dateOrNull, copyFrom: z.string() })
      .parse({ stageId: formData.get("stageId"), label: formData.get("label"), effectiveFrom: formData.get("effectiveFrom") ?? "", copyFrom: formData.get("copyFrom") ?? "" });
    const items = d.copyFrom ? await db.syllabusItem.findMany({ where: { syllabusVersionId: d.copyFrom } }) : [];
    await db.$transaction(async (tx) => {
      // The previous active syllabus for this stage is retired, not deleted, so old attempts keep their link.
      await tx.syllabusVersion.updateMany({ where: { stageId: d.stageId, status: "ACTIVE" }, data: { status: "RETIRED" } });
      const sv = await tx.syllabusVersion.create({ data: { stageId: d.stageId, label: d.label, effectiveFrom: d.effectiveFrom } });
      if (items.length) await tx.syllabusItem.createMany({ data: items.map((i) => ({ syllabusVersionId: sv.id, topicId: i.topicId, sortOrder: i.sortOrder })) });
      await audit(tx, { actorId: user.id, action: "syllabus_version.create", entityType: "syllabus_version", entityId: sv.id, summary: `New syllabus version ${d.label} (${items.length} topics copied)` });
    });
  } catch (e) {
    fail(path, e);
  }
  redirectWith(path, { ok: "New syllabus version created; the previous one is retired but kept." });
}

export async function saveSyllabusTopics(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const examId = String(formData.get("examId"));
  const syllabusVersionId = String(formData.get("syllabusVersionId"));
  const topicIds = formData.getAll("topicIds").map(String);
  await db.$transaction(async (tx) => {
    await tx.syllabusItem.deleteMany({ where: { syllabusVersionId, topicId: { notIn: topicIds } } });
    const existing = new Set((await tx.syllabusItem.findMany({ where: { syllabusVersionId } })).map((i) => i.topicId));
    await tx.syllabusItem.createMany({ data: topicIds.filter((t) => !existing.has(t)).map((topicId) => ({ syllabusVersionId, topicId })) });
    await audit(tx, { actorId: user.id, action: "syllabus.topics", entityType: "syllabus_version", entityId: syllabusVersionId, summary: `Syllabus now has ${topicIds.length} topics` });
  });
  revalidatePath(`/admin/exams/${examId}`);
  redirectWith(`/admin/exams/${examId}`, { ok: `Syllabus saved with ${topicIds.length} topics.` });
}
