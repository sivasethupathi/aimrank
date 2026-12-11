import { describe, expect, it } from "vitest";
import { displayStatus } from "./status";

const now = new Date("2026-12-09T10:00:00Z");
describe("displayStatus", () => {
  it("covers the lifecycle", () => {
    expect(displayStatus({ retiredAt: null, publishedVersionId: null, releaseAt: null }, "DRAFT", now)).toBe("DRAFT");
    expect(displayStatus({ retiredAt: null, publishedVersionId: null, releaseAt: null }, "IN_REVIEW", now)).toBe("IN_REVIEW");
    expect(displayStatus({ retiredAt: null, publishedVersionId: "v", releaseAt: null }, "APPROVED", now)).toBe("APPROVED_UNSCHEDULED");
    expect(displayStatus({ retiredAt: null, publishedVersionId: "v", releaseAt: new Date("2027-01-01") }, "APPROVED", now)).toBe("SCHEDULED");
    expect(displayStatus({ retiredAt: null, publishedVersionId: "v", releaseAt: new Date("2026-12-01") }, "IN_REVIEW", now)).toBe("LIVE");
    expect(displayStatus({ retiredAt: now, publishedVersionId: "v", releaseAt: new Date("2026-12-01") }, "APPROVED", now)).toBe("RETIRED");
  });
});
