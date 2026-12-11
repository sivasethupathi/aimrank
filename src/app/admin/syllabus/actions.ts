"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";

const name = z.string().trim().min(2, "Names need at least 2 characters.").max(120);
const PATH = "/admin/syllabus";

async function run(fn: () => Promise<string>) {
  let msg: string;
  try {
    msg = await fn();
  } catch (e) {
    const error = e instanceof z.ZodError ? e.issues[0].message : e instanceof Error && /Unique constraint/i.test(e.message) ? "That name already exists there." : "Something went wrong.";
    redirectWith(PATH, { error });
  }
  redirectWith(PATH, { ok: msg });
}

export async function addSubject(formData: FormData) {
  const user = await requirePermission("exams.manage");
  await run(async () => {
    const s = await db.subject.create({ data: { name: name.parse(formData.get("name")) } });
    await audit(db, { actorId: user.id, action: "subject.create", entityType: "subject", entityId: s.id, summary: `Added subject ${s.name}` });
    return `Added subject ${s.name}.`;
  });
}

export async function addTopic(formData: FormData) {
  const user = await requirePermission("exams.manage");
  await run(async () => {
    const t = await db.topic.create({ data: { subjectId: String(formData.get("subjectId")), name: name.parse(formData.get("name")) } });
    await audit(db, { actorId: user.id, action: "topic.create", entityType: "topic", entityId: t.id, summary: `Added topic ${t.name}` });
    return `Added topic ${t.name}.`;
  });
}

export async function addChild(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const kind = z.enum(["subtopic", "concept"]).parse(formData.get("kind"));
  await run(async () => {
    const topicId = String(formData.get("topicId"));
    const n = name.parse(formData.get("name"));
    const created = kind === "subtopic" ? await db.subtopic.create({ data: { topicId, name: n } }) : await db.concept.create({ data: { topicId, name: n } });
    await audit(db, { actorId: user.id, action: `${kind}.create`, entityType: kind, entityId: created.id, summary: `Added ${kind} ${n}` });
    return `Added ${kind} ${n}.`;
  });
}

export async function rename(formData: FormData) {
  const user = await requirePermission("exams.manage");
  const kind = z.enum(["subject", "topic"]).parse(formData.get("kind"));
  await run(async () => {
    const id = String(formData.get("id"));
    const n = name.parse(formData.get("name"));
    const before = kind === "subject" ? await db.subject.update({ where: { id }, data: { name: n } }) : await db.topic.update({ where: { id }, data: { name: n } });
    await audit(db, { actorId: user.id, action: `${kind}.rename`, entityType: kind, entityId: id, summary: `Renamed ${kind} to ${n}`, after: { name: n }, before: { id: before.id } });
    return "Renamed. Existing questions keep their link.";
  });
}
