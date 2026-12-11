import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { db } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const data = await db.user.findUnique({
    where: { id: user.id },
    select: {
      id: true, name: true, email: true, mobile: true, createdAt: true, onboardedAt: true,
      profile: true,
      registrations: { select: { exam: { select: { name: true } }, targetDate: true, createdAt: true } },
      consents: { select: { consentType: true, version: true, grantedAt: true, withdrawnAt: true } },
      sessions: { select: { userAgent: true, createdAt: true, expiresAt: true, revokedAt: true } },
    },
  });
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json",
      "content-disposition": `attachment; filename="publicexam-my-data.json"`,
    },
  });
}
