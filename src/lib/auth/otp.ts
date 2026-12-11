import "server-only";
import { db } from "@/lib/db";
import { randomOtp, sha256, safeEqualHex } from "./crypto";
import type { Identifier } from "./identifier";
import { sendOtp } from "./notify";

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;
const SEND_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const secret = () => process.env.AUTH_SECRET ?? "dev-only-secret-change-me";
const hashCode = (destination: string, code: string) => sha256(`${secret()}:${destination}:${code}`);

export async function requestOtp(id: Identifier): Promise<{ ok: true } | { ok: false; error: string }> {
  const since = new Date(Date.now() - SEND_WINDOW_MS);
  const recent = await db.otpRequest.count({ where: { destination: id.value, createdAt: { gte: since } } });
  if (recent >= MAX_SENDS_PER_WINDOW) {
    return { ok: false, error: "Too many codes requested. Please wait 15 minutes and try again." };
  }
  const code = randomOtp();
  await db.otpRequest.create({
    data: {
      channel: id.kind === "email" ? "EMAIL" : "SMS",
      destination: id.value,
      codeHash: hashCode(id.value, code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });
  try {
    await sendOtp(id, code);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not send the code." };
  }
  return { ok: true };
}

export async function verifyOtp(id: Identifier, code: string): Promise<boolean> {
  const otp = await db.otpRequest.findFirst({
    where: { destination: id.value, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp || otp.attempts >= MAX_ATTEMPTS) return false;
  const match = /^\d{6}$/.test(code) && safeEqualHex(otp.codeHash, hashCode(id.value, code));
  await db.otpRequest.update({
    where: { id: otp.id },
    data: match ? { consumedAt: new Date() } : { attempts: { increment: 1 } },
  });
  return match;
}
