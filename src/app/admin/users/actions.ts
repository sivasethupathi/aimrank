"use server";

import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth/dal";
import { redirectWith } from "@/lib/flash";
import { parseIdentifier } from "@/lib/auth/identifier";
import { AdminRole } from "@/generated/prisma/enums";

const roleSchema = z.enum(Object.values(AdminRole) as [AdminRole, ...AdminRole[]]);

export async function setRoles(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const userId = String(formData.get("userId"));
  const back = String(formData.get("back") ?? "/admin/users");
  const roles = formData.getAll("roles").map((r) => roleSchema.parse(r));
  if (userId === actor.id && !roles.includes("SUPER_ADMIN")) redirectWith(back, { error: "You cannot remove your own super admin role." });
  const before = await db.userRole.findMany({ where: { userId } });
  await db.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId, role: { notIn: roles } } });
    for (const role of roles) {
      await tx.userRole.upsert({ where: { userId_role: { userId, role } }, create: { userId, role, grantedBy: actor.id }, update: {} });
    }
    await audit(tx, { actorId: actor.id, action: "user.roles", entityType: "user", entityId: userId, summary: `Roles set to ${roles.join(", ") || "none"}`, before: before.map((r) => r.role), after: roles });
  });
  redirectWith(back, { ok: "Roles saved." });
}

export async function addStaff(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const id = parseIdentifier(String(formData.get("identifier") ?? ""));
  const name = String(formData.get("name") ?? "").trim();
  const role = roleSchema.safeParse(formData.get("role"));
  if (!id || !role.success) redirectWith("/admin/users", { error: "Enter a valid email or mobile and choose a role." });
  const where = id.kind === "email" ? { email: id.value } : { mobile: id.value };
  await db.$transaction(async (tx) => {
    const user = (await tx.user.findUnique({ where })) ?? (await tx.user.create({ data: { name, ...where } }));
    await tx.userRole.upsert({ where: { userId_role: { userId: user.id, role: role.data } }, create: { userId: user.id, role: role.data, grantedBy: actor.id }, update: {} });
    await audit(tx, { actorId: actor.id, action: "user.roles", entityType: "user", entityId: user.id, summary: `Granted ${role.data} to ${id.value}` });
  });
  redirectWith("/admin/users", { ok: `Done. They can log in at /login with ${id.value}.` });
}

export async function setStatus(formData: FormData) {
  const actor = await requirePermission("users.manage");
  const userId = String(formData.get("userId"));
  const status = z.enum(["ACTIVE", "SUSPENDED"]).parse(formData.get("status"));
  if (userId === actor.id) redirectWith("/admin/users", { error: "You cannot suspend yourself." });
  await db.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { status } });
    if (status === "SUSPENDED") await tx.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: "user.status", entityType: "user", entityId: userId, summary: `Account ${status.toLowerCase()}` });
  });
  redirectWith("/admin/users", { ok: status === "SUSPENDED" ? "Account suspended and signed out." : "Account re-activated." });
}
