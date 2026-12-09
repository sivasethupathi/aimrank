import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasPermission } from "@/lib/auth/roles";
import { buildTemplate } from "@/lib/questions/import/template";
import { db } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !hasPermission(user.roles.map((r) => r.role), "admin.access")) {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }
  // Use a real exam, stage and topic from this site in the example row when they exist.
  const stage = await db.examStage.findFirst({ include: { examVersion: { include: { exam: true } } }, orderBy: { sortOrder: "asc" } });
  const topic = await db.topic.findFirst({ include: { subject: true } });
  const example = stage && topic ? [{ exam: `${stage.examVersion.exam.code}/${stage.code}`, subject: topic.subject.name, topic: topic.name }] : [];
  const buf = await buildTemplate(example);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": 'attachment; filename="publicexam-question-template.xlsx"',
    },
  });
}
