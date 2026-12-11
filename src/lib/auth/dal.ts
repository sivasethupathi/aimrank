import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser } from "./session";
import { hasPermission, type Permission } from "./roles";

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireCandidate() {
  const user = await requireUser();
  if (!user.onboardedAt) redirect("/onboarding");
  return user;
}

export async function requirePermission(perm: Permission) {
  const user = await requireUser();
  const roles = user.roles.map((r) => r.role);
  if (!hasPermission(roles, perm)) redirect(perm === "admin.access" ? "/" : "/admin?denied=1");
  return user;
}

export function userRoles(user: { roles: { role: import("@/generated/prisma/enums").AdminRole }[] }) {
  return user.roles.map((r) => r.role);
}
