"use server";

import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";
import { parseIstDateTime } from "@/lib/format";
import { commitBatch, createBatchFromFile, discardBatch } from "@/lib/questions/import/batches";
import { scheduleBatch } from "@/lib/questions/service";

export async function uploadBatch(formData: FormData) {
  const user = await requirePermission("questions.import");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) redirectWith("/admin/imports", { error: "Choose an Excel file to upload." });
  const res = await createBatchFromFile({
    file,
    name: String(formData.get("name") ?? "").trim(),
    createMissingTopics: formData.get("createMissingTopics") === "on",
    actorId: user.id,
  });
  if (!res.ok) redirectWith("/admin/imports", { error: res.error });
  redirectWith(`/admin/imports/${res.batchId}`, { ok: "File checked. Review the results below, then import." });
}

export async function importBatch(formData: FormData) {
  const user = await requirePermission("questions.import");
  const id = String(formData.get("id"));
  const res = await commitBatch(id, user.id, { submitForReview: formData.get("submitForReview") === "on" });
  if (!res.ok) redirectWith(`/admin/imports/${id}`, { error: res.error });
  redirectWith(`/admin/imports/${id}`, { ok: `Imported: ${res.created} new question(s), ${res.updated} updated.` });
}

export async function discard(formData: FormData) {
  const user = await requirePermission("questions.import");
  const id = String(formData.get("id"));
  await discardBatch(id, user.id);
  redirectWith("/admin/imports", { ok: "Batch discarded. Nothing was added to the question bank." });
}

export async function schedule(formData: FormData) {
  const user = await requirePermission("questions.schedule");
  const id = String(formData.get("id"));
  const now = formData.get("when") === "now";
  const at = now ? new Date() : parseIstDateTime(String(formData.get("releaseAt") ?? ""));
  if (!at) redirectWith(`/admin/imports/${id}`, { error: "Choose a release date and time." });
  const count = await scheduleBatch(id, at, user.id);
  const batch = await db.importBatch.findUnique({ where: { id }, select: { name: true } });
  redirectWith(`/admin/imports/${id}`, {
    ok: now
      ? `${count} approved question(s) from "${batch?.name}" are now live. Questions approved later go live immediately too.`
      : `${count} approved question(s) scheduled. Questions approved later will follow the same date.`,
  });
}
