"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";
import { parseIstDateTime } from "@/lib/format";
import { TEMPLATE_COLUMNS, type RawRow } from "@/lib/questions/import/columns";
import { validateRows } from "@/lib/questions/import/validate";
import { buildValidationContext, createQuestion, saveNewContent, setQuestionRelease, setRetired, submitForReview, WorkflowError } from "@/lib/questions/service";

export type QuestionFormState = { errors?: string[]; warnings?: string[] };

/** The editor posts the same fields as an Excel row, so it goes through exactly the same checks. */
export async function saveQuestion(_: QuestionFormState, formData: FormData): Promise<QuestionFormState> {
  const user = await requirePermission("questions.edit");
  const raw: RawRow = {};
  for (const c of TEMPLATE_COLUMNS) {
    const v = formData.get(c.key);
    if (typeof v === "string" && v.trim()) raw[c.key] = v;
  }
  const ctx = await buildValidationContext(true);
  const [res] = validateRows([{ rowNumber: 1, raw }], ctx);
  if (res.action === "ERROR" || !res.data) return { errors: res.errors, warnings: res.warnings };
  const sendToReview = formData.get("sendToReview") === "on";
  const changeNote = String(formData.get("changeNote") ?? "").trim() || undefined;

  const id = await db.$transaction(async (tx) => {
    let questionId: string;
    if (res.action === "UPDATE") {
      const q = await tx.question.findUniqueOrThrow({ where: { code: res.data!.code! } });
      const versionId = await saveNewContent(tx, q.id, res.data!, { authorId: user.id, changeNote });
      if (sendToReview) await tx.questionVersion.update({ where: { id: versionId }, data: { status: "IN_REVIEW" } });
      questionId = q.id;
      await audit(tx, { actorId: user.id, action: "question.edit", entityType: "question", entityId: q.id, summary: `Edited ${q.code}${changeNote ? `: ${changeNote}` : ""}` });
    } else {
      const created = await createQuestion(tx, res.data!, { authorId: user.id, origin: "MANUAL" });
      if (sendToReview) await tx.questionVersion.updateMany({ where: { questionId: created.id }, data: { status: "IN_REVIEW" } });
      questionId = created.id;
      await audit(tx, { actorId: user.id, action: "question.create", entityType: "question", entityId: created.id, summary: `Created ${created.code}` });
    }
    return questionId;
  });
  revalidatePath("/admin/questions");
  redirect(`/admin/questions/${id}?ok=${encodeURIComponent(sendToReview ? "Saved and sent for review." : "Saved as draft.")}`);
}

export async function submitSelected(formData: FormData) {
  const user = await requirePermission("questions.edit");
  const ids = formData.getAll("questionId").map(String);
  const back = String(formData.get("back") ?? "/admin/questions");
  if (!ids.length) redirectWith(back, { error: "Tick at least one question." });
  const n = await submitForReview(ids, user.id);
  redirectWith(back, { ok: `${n} question(s) sent for review.` });
}

export async function questionAction(formData: FormData) {
  const id = String(formData.get("id"));
  const op = String(formData.get("op"));
  const path = `/admin/questions/${id}`;
  try {
    if (op === "submit") {
      const user = await requirePermission("questions.edit");
      await submitForReview([id], user.id);
      redirectWith(path, { ok: "Sent for review." });
    }
    if (op === "release-now" || op === "schedule" || op === "unschedule") {
      const user = await requirePermission("questions.schedule");
      const at = op === "release-now" ? new Date() : op === "unschedule" ? null : parseIstDateTime(String(formData.get("releaseAt") ?? ""));
      if (op === "schedule" && !at) redirectWith(path, { error: "Choose a date and time." });
      await setQuestionRelease(id, at, user.id);
      redirectWith(path, { ok: op === "release-now" ? "The question is live." : op === "unschedule" ? "Release removed; the question is hidden from candidates." : "Release scheduled." });
    }
    if (op === "retire" || op === "restore") {
      const user = await requirePermission("questions.retire");
      await setRetired(id, op === "retire", user.id);
      redirectWith(path, { ok: op === "retire" ? "Retired. It will not appear in new tests; history is kept." : "Restored." });
    }
  } catch (e) {
    if (e instanceof WorkflowError) redirectWith(path, { error: e.message });
    throw e;
  }
  redirectWith(path, { error: "Unknown action." });
}
