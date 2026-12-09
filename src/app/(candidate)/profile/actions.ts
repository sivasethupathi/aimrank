"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireCandidate } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";
import { LANGUAGES } from "@/lib/questions/constants";

const optional = z.string().trim().max(120).transform((s) => s || null);

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  language: z.string().refine((l) => l in LANGUAGES, "Choose a language."),
  examIds: z.array(z.string()).min(1, "Keep at least one exam selected."),
  state: optional,
  education: optional,
  employmentStatus: optional,
  coachingInstitute: optional,
});

export async function updateProfile(formData: FormData) {
  const user = await requireCandidate();
  const parsed = schema.safeParse({
    name: formData.get("name"),
    language: formData.get("language"),
    examIds: formData.getAll("examIds"),
    state: formData.get("state") ?? "",
    education: formData.get("education") ?? "",
    employmentStatus: formData.get("employmentStatus") ?? "",
    coachingInstitute: formData.get("coachingInstitute") ?? "",
  });
  if (!parsed.success) redirectWith("/profile", { error: parsed.error.issues[0].message });
  const d = parsed.data;
  const exams = await db.exam.findMany({ where: { id: { in: d.examIds }, isActive: true }, select: { id: true } });
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name: d.name } }),
    db.candidateProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, preferredLanguage: d.language, state: d.state, education: d.education, employmentStatus: d.employmentStatus, coachingInstitute: d.coachingInstitute },
      update: { preferredLanguage: d.language, state: d.state, education: d.education, employmentStatus: d.employmentStatus, coachingInstitute: d.coachingInstitute },
    }),
    db.candidateExamRegistration.deleteMany({ where: { userId: user.id, examId: { notIn: exams.map((e) => e.id) } } }),
    ...exams.map((e) =>
      db.candidateExamRegistration.upsert({
        where: { userId_examId: { userId: user.id, examId: e.id } },
        create: { userId: user.id, examId: e.id },
        update: {},
      }),
    ),
  ]);
  revalidatePath("/home");
  redirectWith("/profile", { ok: "Profile saved." });
}

export async function signOutOtherDevices() {
  const user = await requireCandidate();
  const { cookies } = await import("next/headers");
  const { sha256 } = await import("@/lib/auth/crypto");
  const { SESSION_COOKIE } = await import("@/lib/auth/session");
  const token = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const res = await db.session.updateMany({
    where: { userId: user.id, revokedAt: null, tokenHash: { not: sha256(token) } },
    data: { revokedAt: new Date() },
  });
  redirectWith("/profile", { ok: `Signed out of ${res.count} other device(s).` });
}
