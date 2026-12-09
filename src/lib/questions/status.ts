import type { VersionStatus } from "@/generated/prisma/enums";

export type DisplayStatus = "RETIRED" | "LIVE" | "SCHEDULED" | "APPROVED_UNSCHEDULED" | "IN_REVIEW" | "DRAFT" | "REJECTED";

export const DISPLAY_STATUS_LABELS: Record<DisplayStatus, string> = {
  LIVE: "Live",
  SCHEDULED: "Scheduled",
  APPROVED_UNSCHEDULED: "Approved, not scheduled",
  IN_REVIEW: "In review",
  DRAFT: "Draft",
  REJECTED: "Rejected",
  RETIRED: "Retired",
};

/**
 * A question is visible to candidates only when it has an approved (published) version,
 * a release time that has passed, and it is not retired.
 */
export function displayStatus(
  q: { retiredAt: Date | null; publishedVersionId: string | null; releaseAt: Date | null },
  latestVersionStatus: VersionStatus,
  now: Date = new Date(),
): DisplayStatus {
  if (q.retiredAt) return "RETIRED";
  if (q.publishedVersionId) {
    if (!q.releaseAt) return "APPROVED_UNSCHEDULED";
    return q.releaseAt <= now ? "LIVE" : "SCHEDULED";
  }
  if (latestVersionStatus === "IN_REVIEW") return "IN_REVIEW";
  if (latestVersionStatus === "REJECTED") return "REJECTED";
  return "DRAFT";
}

/** Prisma "where" fragment for questions candidates may see right now. */
export function liveWhere(now: Date = new Date()) {
  return { retiredAt: null, publishedVersionId: { not: null }, releaseAt: { lte: now } } as const;
}

/** Normalises text for duplicate detection: case, whitespace and punctuation are ignored. */
export function normaliseForHash(stem: string, options: string[]): string {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return [norm(stem), ...options.map(norm).sort()].join("|");
}
