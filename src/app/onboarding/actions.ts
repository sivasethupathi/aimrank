"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/dal";
import { CURRENT_CONSENT } from "@/lib/candidate/consent";
import { LANGUAGES } from "@/lib/questions/constants";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100),
  language: z.string().refine((l) => l in LANGUAGES, "Choose a language."),
  examIds: z.array(z.string()).min(1, "Choose at least one exam you are preparing for."),
  consent: z.literal("yes", { error: "Please accept the terms and privacy notice to continue." }),
});

export type OnboardingState = { error?: string };

export async function completeOnboarding(_: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const user = await requireUser();
  const parsed = schema.safeParse({
    name: formData.get("name"),
    language: formData.get("language"),
    examIds: formData.getAll("examIds"),
    consent: formData.get("consent"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, language, examIds } = parsed.data;
  const exams = await db.exam.findMany({ where: { id: { in: examIds }, isActive: true }, select: { id: true } });

  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name, onboardedAt: user.onboardedAt ?? new Date() } }),
    db.candidateProfile.upsert({
      where: { userId: user.id },
      create: { userId: user.id, preferredLanguage: language },
      update: { preferredLanguage: language },
    }),
    db.candidateExamRegistration.deleteMany({ where: { userId: user.id, examId: { notIn: exams.map((e) => e.id) } } }),
    ...exams.map((e, i) =>
      db.candidateExamRegistration.upsert({
        where: { userId_examId: { userId: user.id, examId: e.id } },
        create: { userId: user.id, examId: e.id, isPrimary: i === 0 },
        update: {},
      }),
    ),
    db.candidateConsent.create({ data: { userId: user.id, consentType: CURRENT_CONSENT.type, version: CURRENT_CONSENT.version } }),
  ]);
  redirect("/home");
}
