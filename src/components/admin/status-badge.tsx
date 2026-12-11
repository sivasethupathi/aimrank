import { Badge } from "@/components/ui";
import { DISPLAY_STATUS_LABELS, type DisplayStatus } from "@/lib/questions/status";

const TONE: Record<DisplayStatus, "green" | "blue" | "violet" | "amber" | "slate" | "red"> = {
  LIVE: "green", SCHEDULED: "blue", APPROVED_UNSCHEDULED: "violet", IN_REVIEW: "amber", DRAFT: "slate", REJECTED: "red", RETIRED: "slate",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return <Badge tone={TONE[status]}>{DISPLAY_STATUS_LABELS[status]}</Badge>;
}
