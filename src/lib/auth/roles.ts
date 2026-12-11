import type { AdminRole } from "@/generated/prisma/enums";

export const ROLE_LABELS: Record<AdminRole, string> = {
  SUPER_ADMIN: "Super admin",
  CONTENT_MANAGER: "Content manager",
  REVIEWER: "Subject reviewer",
  EXAM_MANAGER: "Exam setup manager",
  SUPPORT: "Support",
};

/** What each permission needs. SUPER_ADMIN always passes. */
export const PERMISSIONS = {
  "admin.access": ["CONTENT_MANAGER", "REVIEWER", "EXAM_MANAGER", "SUPPORT"],
  "questions.edit": ["CONTENT_MANAGER"],
  "questions.import": ["CONTENT_MANAGER"],
  "questions.review": ["REVIEWER"],
  "questions.schedule": ["CONTENT_MANAGER"],
  "questions.retire": ["CONTENT_MANAGER"],
  "exams.manage": ["EXAM_MANAGER"],
  "users.view": ["SUPPORT"],
  "users.manage": [],
  "audit.view": [],
} as const satisfies Record<string, readonly AdminRole[]>;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(roles: readonly AdminRole[], perm: Permission): boolean {
  if (roles.includes("SUPER_ADMIN")) return true;
  return (PERMISSIONS[perm] as readonly AdminRole[]).some((r) => roles.includes(r));
}
