import "server-only";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import type { Prisma } from "@/generated/prisma/client";
import { buildValidationContext, createQuestion, saveNewContent } from "../service";
import { parseQuestionWorkbook } from "./parse";
import { validateRows, type NormalisedRow } from "./validate";
import type { RawRow } from "./columns";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;

type StoredRow = { raw: RawRow; normalised: NormalisedRow | null };

/** Step 1: read and check the file. Nothing is added to the question bank yet. */
export async function createBatchFromFile(input: {
  file: File;
  name: string;
  createMissingTopics: boolean;
  actorId: string;
}): Promise<{ ok: true; batchId: string } | { ok: false; error: string }> {
  const { file } = input;
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { ok: false, error: "Please upload an Excel .xlsx file." };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "The file is larger than 10 MB. Please split it." };

  const parsed = await parseQuestionWorkbook(await file.arrayBuffer());
  if (!parsed.ok) return parsed;

  const ctx = await buildValidationContext(input.createMissingTopics);
  const results = validateRows(parsed.rows, ctx);
  const errorRows = results.filter((r) => r.action === "ERROR").length;

  const batch = await db.$transaction(async (tx) => {
    const b = await tx.importBatch.create({
      data: {
        name: input.name || file.name.replace(/\.xlsx$/i, ""),
        fileName: file.name,
        createMissingTopics: input.createMissingTopics,
        totalRows: results.length,
        validRows: results.length - errorRows,
        errorRows,
        uploadedById: input.actorId,
      },
    });
    await tx.importBatchRow.createMany({
      data: results.map((r) => ({
        batchId: b.id,
        rowNumber: r.rowNumber,
        action: r.action,
        data: { raw: r.raw, normalised: r.data } as unknown as Prisma.InputJsonValue,
        errors: r.errors.length ? r.errors : undefined,
        warnings: r.warnings.length ? r.warnings : undefined,
      })),
    });
    await audit(tx, {
      actorId: input.actorId,
      action: "batch.upload",
      entityType: "import_batch",
      entityId: b.id,
      summary: `Uploaded ${file.name}: ${results.length} rows, ${errorRows} with errors`,
    });
    return b;
  });
  return { ok: true, batchId: batch.id };
}

/**
 * Step 2: save the valid rows into the question bank as drafts (or new versions for updates).
 * Rows are re-checked first, because the bank may have changed since the upload.
 */
export async function commitBatch(
  batchId: string,
  actorId: string,
  opts: { submitForReview: boolean },
): Promise<{ ok: true; created: number; updated: number } | { ok: false; error: string }> {
  const batch = await db.importBatch.findUnique({ where: { id: batchId }, include: { rows: { orderBy: { rowNumber: "asc" } } } });
  if (!batch) return { ok: false, error: "Batch not found." };
  if (batch.status !== "VALIDATED") return { ok: false, error: "This batch has already been imported or discarded." };

  const ctx = await buildValidationContext(batch.createMissingTopics);
  const toCheck = batch.rows.filter((r) => r.action !== "ERROR");
  const recheck = validateRows(toCheck.map((r) => ({ rowNumber: r.rowNumber, raw: (r.data as unknown as StoredRow).raw })), ctx);
  const newlyBad = recheck.filter((r) => r.action === "ERROR");
  if (newlyBad.length) {
    await db.$transaction(
      newlyBad.map((r) =>
        db.importBatchRow.update({
          where: { batchId_rowNumber: { batchId, rowNumber: r.rowNumber } },
          data: { action: "ERROR", errors: r.errors },
        }),
      ),
    );
    await db.importBatch.update({
      where: { id: batchId },
      data: { validRows: { decrement: newlyBad.length }, errorRows: { increment: newlyBad.length } },
    });
    return { ok: false, error: `${newlyBad.length} row(s) no longer pass the checks (the bank changed since upload). They are now marked; review and import again.` };
  }

  let created = 0;
  let updated = 0;
  await db.$transaction(
    async (tx) => {
      for (const r of recheck) {
        const data = r.data!;
        let questionId: string;
        if (r.action === "UPDATE") {
          const q = await tx.question.findUniqueOrThrow({ where: { code: data.code! } });
          await saveNewContent(tx, q.id, data, { authorId: actorId, batchId, changeNote: `Updated from batch "${batch.name}"` });
          questionId = q.id;
          updated++;
        } else {
          questionId = (await createQuestion(tx, data, { authorId: actorId, batchId, origin: "IMPORT" })).id;
          created++;
        }
        await tx.importBatchRow.update({
          where: { batchId_rowNumber: { batchId, rowNumber: r.rowNumber } },
          data: { questionId, data: { raw: r.raw, normalised: data } as unknown as Prisma.InputJsonValue },
        });
      }
      const ids = (await tx.importBatchRow.findMany({ where: { batchId, questionId: { not: null } }, select: { questionId: true } })).map((r) => r.questionId!);
      if (opts.submitForReview && ids.length) {
        await tx.questionVersion.updateMany({ where: { questionId: { in: ids }, status: "DRAFT" }, data: { status: "IN_REVIEW" } });
      }
      await tx.importBatch.update({ where: { id: batchId }, data: { status: "IMPORTED", importedAt: new Date() } });
      await audit(tx, {
        actorId,
        action: "batch.import",
        entityType: "import_batch",
        entityId: batchId,
        summary: `Imported "${batch.name}": ${created} new, ${updated} updated${opts.submitForReview ? ", sent for review" : ""}`,
      });
    },
    { timeout: 10 * 60 * 1000, maxWait: 30_000 },
  );
  return { ok: true, created, updated };
}

export async function discardBatch(batchId: string, actorId: string) {
  await db.$transaction(async (tx) => {
    const b = await tx.importBatch.update({ where: { id: batchId, status: "VALIDATED" }, data: { status: "DISCARDED" } });
    await audit(tx, { actorId, action: "batch.discard", entityType: "import_batch", entityId: batchId, summary: `Discarded "${b.name}"` });
  });
}
