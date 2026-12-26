import { it, expect } from "vitest";
import { convert, day, demo, fresh, Key, moveTo, wasSent } from "./jobs";
it("normalizes stages and dates", () => {
  let j = convert(["A", "rejected", new Date(2026, 0, 8)], {
    company: 0,
    status: 1,
    applied: 2,
  } as Record<Key, number>);
  expect([j.company, j.status, j.applied]).toEqual([
    "A",
    "Closed",
    "2026-01-08",
  ]);
});
it("preserves unknown status in notes", () => {
  expect(
    convert(["hold"], { status: 0 } as Record<Key, number>).notes,
  ).toContain("hold");
});
it("includes examples for interviews and offers", () =>
  expect(demo().some((j) => j.status === "Offer")).toBe(true));
const from = (head: string[], row: unknown[], map: Partial<Record<Key, number>>) =>
  convert(row, map as Record<Key, number>, head);
it("keeps ready, closed reasons and submitted jobs with no status", () => {
  const status = (s: string, applied = "") => {
    const j = from([], ["A", s, applied], { company: 0, status: 1, applied: 2 });
    return [j.status, j.reason];
  };
  expect(status("Ready to Submit")).toEqual(["Ready to Submit", ""]);
  expect(status("No Response")).toEqual(["Closed", "No Response"]);
  expect(status("Rejected")).toEqual(["Closed", "Rejected"]);
  expect(status("Submitted")).toEqual(["Applied", ""]);
  expect(status("", "2026-12-01")).toEqual(["Applied", ""]);
  expect(status("")).toEqual(["Saved", ""]);
});
it("keeps unmapped columns and furthest stage", () => {
  const j = from(
    ["Company", "ATS Estimate", "Furthest Stage", "Resume PDF", "Resume Version"],
    ["A", 96, "Interview", "a.pdf", "a.pdf"],
    { company: 0, resume_file: 3 },
  );
  expect(j.notes).toBe("ATS Estimate: 96");
  expect(j.furthest).toBe("Interview");
});
it("dates a job only when it is submitted", () => {
  const saved = { ...fresh(), status: "Saved", applied: "" };
  expect(moveTo(saved, "Ready to Submit").applied).toBe("");
  expect(moveTo(saved, "Closed").applied).toBe("");
  expect(moveTo(saved, "Applied").applied).toBe(day());
  expect(moveTo(fresh(), "Saved").applied).toBe("");
  expect(moveTo({ ...saved, applied: "2026-01-02" }, "Offer").applied).toBe(
    "2026-01-02",
  );
});
it("counts only submitted jobs as applications", () => {
  const j = { ...fresh(), applied: "" };
  expect(wasSent({ ...j, status: "Ready to Submit" })).toBe(false);
  expect(wasSent({ ...j, status: "Closed" })).toBe(false);
  expect(wasSent({ ...j, status: "Closed", reason: "No Response" })).toBe(true);
});
