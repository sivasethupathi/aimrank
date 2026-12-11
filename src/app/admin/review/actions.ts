"use server";

import { revalidatePath } from "next/cache";
import { requirePermission, userRoles } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";
import { reviewVersions, WorkflowError } from "@/lib/questions/service";

export async function review(formData: FormData) {
  const user = await requirePermission("questions.review");
  const decision = formData.get("decision") === "REJECTED" ? "REJECTED" : "APPROVED";
  const ids = formData.getAll("versionId").map(String);
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const back = String(formData.get("back") ?? "/admin/review");
  if (decision === "REJECTED" && !notes) redirectWith(back, { error: "Please add a note saying what needs fixing." });
  let count = 0;
  try {
    count = await reviewVersions(ids, decision, notes, { id: user.id, roles: userRoles(user) });
  } catch (e) {
    if (e instanceof WorkflowError) redirectWith(back, { error: e.message });
    throw e;
  }
  revalidatePath("/admin");
  redirectWith(back, { ok: `${decision === "APPROVED" ? "Approved" : "Sent back"} ${count} question(s).` });
}
