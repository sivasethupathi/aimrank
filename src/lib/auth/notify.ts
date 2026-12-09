import "server-only";
import nodemailer from "nodemailer";
import type { Identifier } from "./identifier";

/**
 * Delivers one-time login codes.
 * - Email: SMTP when SMTP_HOST is set, otherwise printed to the server log (development).
 * - SMS: needs an Indian DLT-registered provider (e.g. MSG91). Until SMS_PROVIDER is
 *   configured, codes are printed to the server log in development and refused in production.
 */
export async function sendOtp(id: Identifier, code: string): Promise<void> {
  const text = `Your PublicExam login code is ${code}. It expires in 10 minutes. Do not share it.`;

  if (id.kind === "email" && process.env.SMTP_HOST) {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === "true",
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
    });
    await transport.sendMail({
      from: process.env.MAIL_FROM ?? "PublicExam <no-reply@localhost>",
      to: id.value,
      subject: `Your login code: ${code}`,
      text,
    });
    return;
  }

  if (process.env.NODE_ENV === "production" && process.env.OTP_DEV_LOG !== "true") {
    throw new Error(
      id.kind === "email"
        ? "Email delivery is not configured (set SMTP_HOST)."
        : "SMS delivery is not configured yet. Please log in with email.",
    );
  }
  console.info(`[otp] ${id.kind} ${id.value}: ${code}`);
}
