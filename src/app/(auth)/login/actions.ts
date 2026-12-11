"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { maskIdentifier, parseIdentifier } from "@/lib/auth/identifier";
import { requestOtp, verifyOtp } from "@/lib/auth/otp";
import { createSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

export type LoginState = {
  step: "identify" | "verify";
  identifier?: string;
  masked?: string;
  error?: string;
  info?: string;
};

export async function loginAction(prev: LoginState, formData: FormData): Promise<LoginState> {
  const intent = String(formData.get("intent") ?? "send");
  const identifierRaw = String(formData.get("identifier") ?? prev.identifier ?? "");
  const id = parseIdentifier(identifierRaw);
  if (!id) return { step: "identify", identifier: identifierRaw, error: "Enter a valid email address or 10-digit mobile number." };

  if (intent === "send" || intent === "resend") {
    const res = await requestOtp(id);
    if (!res.ok) return { step: intent === "resend" ? "verify" : "identify", identifier: id.value, masked: maskIdentifier(id), error: res.error };
    return { step: "verify", identifier: id.value, masked: maskIdentifier(id), info: intent === "resend" ? "A new code has been sent." : undefined };
  }

  const code = String(formData.get("code") ?? "").replace(/\s/g, "");
  const ok = await verifyOtp(id, code);
  if (!ok) return { step: "verify", identifier: id.value, masked: maskIdentifier(id), error: "That code is wrong or has expired. Try again or request a new code." };

  const now = new Date();
  const where = id.kind === "email" ? { email: id.value } : { mobile: id.value };
  let user = await db.user.findUnique({ where, include: { roles: true } });
  if (user && user.status !== "ACTIVE") {
    return { step: "identify", error: "This account is not active. Please contact support." };
  }
  if (!user) {
    user = await db.user.create({
      data: { name: "", ...where, ...(id.kind === "email" ? { emailVerifiedAt: now } : { mobileVerifiedAt: now }) },
      include: { roles: true },
    });
    await audit(db, { actorId: user.id, action: "user.register", entityType: "user", entityId: user.id, summary: `New account via ${id.kind}` });
  } else {
    await db.user.update({ where: { id: user.id }, data: id.kind === "email" ? { emailVerifiedAt: user.emailVerifiedAt ?? now } : { mobileVerifiedAt: user.mobileVerifiedAt ?? now } });
  }
  await createSession(user.id);

  const next = String(formData.get("next") ?? "");
  if (next.startsWith("/") && !next.startsWith("//")) redirect(next);
  if (user.roles.length) redirect("/admin");
  redirect(user.onboardedAt ? "/home" : "/onboarding");
}
