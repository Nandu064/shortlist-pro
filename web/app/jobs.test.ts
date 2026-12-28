import { it, expect } from "vitest";
import {
  convert,
  day,
  age,
  demo,
  scores,
  furthest,
  progress,
  ending,
  standing,
  waits,
  middle,
  replies,
  attention,
  closes,
  habit,
  people,
  talks,
  sunday,
  toSubmit,
  stages,
  silent,
  duplicate,
  fresh,
  Key,
  matches,
  moveTo,
  sorted,
  wasSent,
} from "./jobs";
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
it("says how a closed job ended", () => {
  const j = { ...fresh(), applied: "", status: "Closed" };
  const from = (reason: string) => ending({ ...j, reason });
  expect(["Rejected", "No Response", "Withdrew", "Not selected for interview"].map(from)).toEqual(
    ["Rejected", "No reply", "Withdrawn", "Rejected"],
  );
  expect(from("Rejected the offer, pay too low")).toBe("Declined");
  expect(from("Offer declined")).toBe("Declined");
  expect(from("Accepted the offer")).toBe("Accepted");
  // These could mean either side, or another job.
  expect(["", "Declined", "Accepted another offer", "Position filled"].map(from)).toEqual(
    ["", "", "", ""],
  );
  expect(ending({ ...j, outcome: "Declined", reason: "Rejected" })).toBe("Declined");
  expect(ending({ ...j, outcome: "Not set", reason: "Rejected" })).toBe("");
  expect(standing({ ...j, status: "Applied", outcome: "Rejected" })).toBe("Applied");
});
it("closes a job with an outcome and clears it when the job reopens", () => {
  const j = moveTo({ ...fresh(), status: "Offer" }, "Declined");
  expect([j.status, j.outcome]).toEqual(["Closed", "Declined"]);
  expect(furthest({ ...j, id: "a" }, [])).toBe("Offer");
  const back = moveTo(j, "Interview");
  expect([back.status, back.outcome]).toEqual(["Interview", ""]);
  const none = { ...fresh(), applied: "" };
  expect(wasSent(moveTo(none, "Rejected"))).toBe(true);
  expect(wasSent(moveTo(none, "Withdrawn"))).toBe(false);
});
it("shows no progress for a job closed before applying", () => {
  const j = { ...fresh(), id: "a", applied: "", status: "Closed" as const, outcome: "" };
  const event = (label: string) => [{ id: "e", job: "a", label, updated: 1 }];
  expect(progress(j, [])).toBe("");
  expect(progress({ ...j, outcome: "Withdrawn" }, event("Saved → Closed"))).toBe("");
  expect(progress({ ...j, status: "Ready to Submit" }, event("Applied → Interview"))).toBe("");
  expect(progress(j, event("Saved → Applied"))).toBe("Applied");
  expect(progress(j, event("Applied → Interview"))).toBe("Interview");
  expect(progress({ ...j, applied: "2026-12-01" }, [])).toBe("Applied");
  expect(progress({ ...j, status: "Screening" }, [])).toBe("Screening");
});
it("imports known outcomes and keeps other words in notes", () => {
  const read = (s: string) => from([], ["A", s], { company: 0, outcome: 1 });
  expect(read("no reply").outcome).toBe("No reply");
  expect(read("Not set")).toMatchObject({ outcome: "Not set", notes: "" });
  expect([read("Hold").outcome, read("Hold").notes]).toEqual(["", "How it ended: Hold"]);
});
it("ignores extra spaces and capitals when searching", () => {
  const found = (q: string) => demo().filter((j) => matches(j, q)).length;
  expect([" STRIPE ", "stripe", "   ", "", "Frontend", "zzz"].map(found)).toEqual(
    [1, 1, 6, 6, 2, 0],
  );
});
it("sorts by company, stage and date with empty dates last", () => {
  const list = [
    { ...fresh(), company: "beta", status: "Offer", applied: "" },
    { ...fresh(), company: "Alpha", status: "Applied", applied: "2026-01-02" },
    { ...fresh(), company: "Cat", status: "Saved", applied: "2026-03-04" },
  ];
  const order = (s: string) => sorted(list, s).map((j) => j.company[0]).join("");
  expect(["", "company", "-company", "status", "applied", "-applied"].map(order))
    .toEqual(["bAC", "AbC", "CbA", "CAb", "ACb", "CAb"]);
});
it("tidies priority words from a spreadsheet", () => {
  const read = (p: string) =>
    from([], ["A", p], { company: 0, priority: 1 }).priority;
  expect(["HIGH", "low", "P1"].map(read)).toEqual(["High", "Low", "P1"]);
});
it("finds a job that was already added", () => {
  const url = "https://www.example.com/jobs/view?gh_jid=12&utm_source=mail";
  const list = [
    { ...fresh(), id: "a", company: "Stripe, Inc.", role: "Frontend Engineer" },
    { ...fresh(), id: "b", company: "Acme", role: "C++ Developer", url },
    { ...fresh(), id: "c", company: "Bare", url: "https://example.com/" },
  ];
  const find = (j: object) => duplicate({ ...fresh(), ...j }, list)?.id;
  expect(find({ company: " stripe ", role: "frontend  engineer" })).toBe("a");
  expect(find({ company: "Stripe", role: "Backend Engineer" })).toBe(undefined);
  expect(find({ company: "Stripe" })).toBe(undefined);
  expect(find({ company: "Acme", role: "C Developer" })).toBe(undefined);
  const link = (url: string) => find({ company: "Other", url });
  expect(link("https://example.com/jobs/view/?ref=x&gh_jid=12")).toBe("b");
  expect(link("https://example.com/jobs/view?gh_jid=13")).toBe(undefined);
  expect(link("https://example.com")).toBe(undefined);
  expect(link("not a link")).toBe(undefined);
  expect(duplicate(list[0], list)).toBe(undefined);
});
it("shows the age of an application and suggests follow-ups", () => {
  const make = (id: string, ago: number, more = {}) => ({
    ...fresh(),
    id,
    applied: day(-ago),
    ...more,
  });
  expect(age(make("", 0))).toBe("today");
  expect(age(make("", 1))).toBe("1 day ago");
  expect(age(make("", 200))).toBe("200 days ago");
  expect(age(make("", -1))).toBe("");
  expect(age(make("", 9, { status: "Interview" }))).toBe("");
  const list = [
    make("recent", 6),
    make("exact", 7),
    make("old", 20),
    make("planned", 20, { follow: day(2) }),
    make("booked", 20, { interview: day(2) }),
    make("closed", 20, { status: "Closed" }),
    make("put off", 20, { nudged: day(-3) }),
    make("again", 30, { nudged: day(-7) }),
    make("no date", 0, { applied: "" }),
  ];
  const ids = (wait: number) => silent(list, wait).map((j) => j.id);
  expect(ids(7)).toEqual(["again", "old", "exact"]);
  expect(ids(25)).toEqual([]);
  expect(ids(3)).toContain("put off");
});
it("compares resumes without letting a small sample win", () => {
  const make = (resume: string, status: string, n: number) =>
    Array.from({ length: n }, () => ({ ...fresh(), resume, status }));
  const sent = [
    ...make("lucky", "Interview", 1),
    ...make("weak", "Applied", 11),
    ...make("weak", "Interview", 1),
    ...make("strong", "Applied", 6),
    ...make("strong", "Interview", 3),
    ...make("strong", "Offer", 1),
    ...make("", "Applied", 2),
    ...make("deleted", "Offer", 1),
  ];
  const resumes = ["unused", "lucky", "weak", "strong"].map((id) => ({
    id,
    name: id,
  }));
  const at = (j: { status: string }, stage: string) =>
    stages.indexOf(j.status) >= stages.indexOf(stage);
  const { rows, none } = scores(sent, resumes, at);
  expect(rows.map((r) => r.id)).toEqual(["strong", "weak", "lucky", "unused"]);
  expect(rows[0]).toMatchObject({ sent: 10, interviews: 4, offers: 1, rate: 40, few: false });
  expect(rows[1].rate).toBe(8);
  expect(rows[2]).toMatchObject({ rate: 100, few: true });
  expect(rows[3]).toMatchObject({ sent: 0, rate: 0 });
  expect(none).toMatchObject({ sent: 3, offers: 1 });
});
it("finds what needs attention", () => {
  const make = (id: string, more = {}) => ({ ...fresh(), id, ...more });
  const list = [
    make("late", { follow: day(-1) }),
    make("due today", { follow: day() }),
    make("closed", { follow: day(-1), status: "Closed" }),
    make("today", { interview: day(), status: "Interview" }),
    make("last", { interview: sunday(), status: "Screening" }),
    make("next week", { interview: day(8), status: "Interview" }),
    make("past", { interview: day(-1), status: "Interview" }),
    make("offer", { interview: day(), status: "Offer" }),
    make("low", { status: "Saved", priority: "Low" }),
    make("any", { status: "Saved" }),
    make("high", { status: "Saved", priority: "High" }),
    make("ready", { status: "Ready to Submit" }),
    make("quiet", { applied: day(-14) }),
    make("recent", { applied: day(-13) }),
  ];
  const ids = (k: keyof typeof attention) =>
    list.filter(attention[k].has).map((j) => j.id);
  expect(ids("overdue")).toEqual(["late"]);
  expect(ids("interviews")).toEqual(["today", "last"]);
  expect(ids("offers")).toEqual(["offer"]);
  expect(ids("silent")).toEqual(["quiet"]);
  expect(toSubmit(list).map((j) => j.id)).toEqual(["ready", "high", "low", "any"]);
  expect(new Date(sunday() + "T12:00").getDay()).toBe(0);
  expect(sunday() >= day()).toBe(true);
});
it("turns recruiter names into contacts", () => {
  const at = (id: string, recruiter: string) => ({ ...fresh(), id, recruiter });
  const list = people(
    [
      at("1", " Sam  Lee "),
      at("2", '"sam lee" <sam@example.com>'),
      at("3", "Kim"),
      at("4", ""),
      at("5", "<only@example.com>"),
    ],
    [{ id: "c", name: "kim", company: "Fernway", email: "", phone: "1", notes: "" }],
  );
  expect(list.map((c) => [c.name, c.email, c.phone, c.jobs.map((j) => j.id).join()])).toEqual([
    ["<only@example.com>", "only@example.com", "", "5"],
    ["kim", "", "1", "3"],
    ["Sam  Lee", "sam@example.com", "", "1,2"],
  ]);
  expect(people([at("1", "Groß"), at("2", "Gross")], []).length).toBe(2);
});
it("lists interview rounds still to come", () => {
  const round = (date: string, type = "", done = false) => ({
    date,
    type,
    people: "Sam Lee",
    questions: "",
    notes: "",
    feedback: "",
    done,
  });
  const make = (more = {}) => ({ ...fresh(), ...more });
  const j = make({
    status: "Interview",
    interview: day(1),
    rounds: [round(day(1), "Technical"), round(day(9)), round(day(-3), "Call", true), round("")],
  });
  expect(talks(j).map((t) => [t.name, t.n])).toEqual([
    ["Technical", 0],
    ["Interview", 1],
  ]);
  expect(talks({ ...j, interview: day(2) }).length).toBe(3);
  expect(talks(make({ status: "Screening", interview: day() }))[0].name).toBe("Screening call");
  expect(attention.interviews.has(make({ rounds: [round(day())] }))).toBe(true);
  expect(attention.interviews.has(make({ rounds: [round(day(), "", true)] }))).toBe(false);
  expect(silent([make({ applied: day(-20), rounds: [round(day(3))] })], 7)).toEqual([]);
  expect(matches(j, "sam lee")).toBe(true);
  expect(matches(j, "false")).toBe(false);
});
it("counts applications per day", () => {
  const at = (n: number) => ({ ...fresh(), applied: day(n) });
  const weeks = habit([at(0), at(0), at(-7), at(-400), { ...fresh(), applied: "" }], 13);
  const days = weeks.flat();
  expect([weeks.length, days.length]).toEqual([13, 91]);
  expect(days.every((d, i) => new Date(d.date + "T12:00").getDay() === (i + 1) % 7)).toBe(true);
  expect(days[90].date).toBe(sunday());
  expect(days.filter((d) => d.total)).toEqual([
    { date: day(-7), total: 1 },
    { date: day(), total: 2 },
  ]);
});
it("follows closing dates until a job is sent", () => {
  const make = (id: string, n: number, status = "Saved") => ({
    ...fresh(),
    id,
    status,
    deadline: day(n),
  });
  const list = [
    make("passed", -1),
    make("later", 8),
    make("week", 7),
    make("tomorrow", 1),
    make("today", 0),
    make("sent", 0, "Applied"),
  ];
  expect(list.map(closes)).toEqual([
    "Closing date passed",
    "",
    "Closes in 7 days",
    "Closes tomorrow",
    "Closes today",
    "",
  ]);
  const ids = (l: { id?: string }[]) => l.map((j) => j.id);
  expect(ids(list.filter(attention.closing.has))).toEqual(["week", "tomorrow", "today"]);
  expect(ids(toSubmit(list))).toEqual(["today", "tomorrow", "week", "later"]);
});
it("reads replies from the history", () => {
  const at = (n: number) => new Date(day(n) + "T12:00").getTime() / 1000;
  const make = (id: string, more = {}) => ({
    ...fresh(),
    id,
    applied: day(-20),
    ...more,
  });
  const list = [
    make("fast", { status: "Interview", source: "LinkedIn" }),
    make("rejected", { status: "Closed", source: " linkedin" }),
    make("ghosted", { status: "Closed", source: "LinkedIn" }),
    make("imported", { status: "Offer", source: "Referral" }),
    make("waiting"),
  ];
  const events = [
    { job: "fast", label: "Created · Applied", updated: at(-20) },
    { job: "fast", label: "Screening → Interview", updated: at(-10) },
    { job: "fast", label: "Applied → Screening", updated: at(-16) },
    { job: "rejected", label: "Applied → Screening", updated: at(-10) },
    { job: "rejected", label: "Screening → Closed", updated: at(-5) },
    { job: "ghosted", label: "Applied → Closed", updated: at(-1) },
    { job: "imported", label: "Created · Offer", updated: at(0) },
  ];
  expect(list.map((j) => furthest(j, events))).toEqual([
    "Interview",
    "Screening",
    "Applied",
    "Offer",
    "Applied",
  ]);
  expect(waits(list, events)).toEqual([4, 10]);
  // The first reply came before these jobs were added, or before the reopening.
  const late = [make("added", { status: "Interview" }), make("reopened")];
  expect(
    waits(late, [
      { job: "added", label: "Created · Screening", updated: at(-10) },
      { job: "added", label: "Screening → Interview", updated: at(0) },
      { job: "reopened", label: "Created · Closed", updated: at(-9) },
      { job: "reopened", label: "Closed → Interview", updated: at(0) },
    ]),
  ).toEqual([]);
  expect(middle([4, 10])).toBe(7);
  expect(middle([1, 3, 50])).toBe(3);
  expect(replies(list, "source", events)).toEqual([
    { name: "LinkedIn", all: 3, got: 2 },
    { name: "Referral", all: 1, got: 1 },
    { name: "", all: 1, got: 0 },
  ]);
});
