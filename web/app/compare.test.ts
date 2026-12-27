import { it, expect } from "vitest";
import { fresh, Job } from "./jobs";
import { compare, evenly, extra, fit, money, skills, sponsored, Terms, verdict, yearly } from "./compare";
const range = (s: string) => {
  const p = yearly(s);
  return p && [p.low, p.high];
};
it("turns pay into dollars a year", () => {
  for (const [text, low, high] of [
    ["$120,000", 120000, 120000],
    ["$120k", 120000, 120000],
    ["120-150k", 120000, 150000],
    ["$120,000 - $150,000 per year", 120000, 150000],
    ["$60/hr", 124800, 124800],
    ["$55 - $65 per hour", 114400, 135200],
    ["$55/hr - $65/hr", 114400, 135200],
    ["W2 $60 hourly", 124800, 124800],
    ["Hourly: $50", 104000, 104000],
    ["$10,000 a month", 120000, 120000],
    ["$130,000 plus $5,000 per month housing", 130000, 130000],
    ["$120,000 + 10% bonus", 120000, 120000],
    ["95000", 95000, 95000],
    ["$120,000 a year, paid monthly", 120000, 120000],
    ["$120,000 paid bi-weekly", 120000, 120000],
    ["Monthly salary of $10,000", 120000, 120000],
    ["$60 (hourly)", 124800, 124800],
    ["$60 paid hourly", 124800, 124800],
    ["From $100k to $150k", 100000, 150000],
    ["$100k up to $150k", 100000, 150000],
    ["$60/hr, 40 hours a week", 124800, 124800],
    ["$60/hr, paid weekly", 124800, 124800],
    ["$10,000 a month, paid monthly", 120000, 120000],
    // A bonus or allowance has its own timing.
    ["$120k base + monthly bonus", 120000, 120000],
    ["$120k with monthly bonus", 120000, 120000],
    ["$120k, monthly performance bonus", 120000, 120000],
    ["$120k (weekly meal allowance)", 120000, 120000],
    ["Monthly bonus and $120k base", 120000, 120000],
    ["$60/hr plus monthly stipend", 124800, 124800],
  ] as const)
    expect([text, range(text)]).toEqual([text, [low, high]]);
});
it("does not guess pay that is unclear", () => {
  for (const text of ["", "$55", "Competitive", "€60,000", "12 LPA", "CAD 90,000", "C$90,000", "$4,000 bi-weekly", "$2,000 every two weeks", "$120,000 an hour", "$500 monthly bonus", "$50 an hour for 20 hours a week", "$30/hr part-time", "$.5k a week", "Up to $150,000 a year", "From $100k", "$100k+", "$120k OTE", "$10,000 paid monthly", "$5,000 paid monthly"])
    expect([text, yearly(text)]).toEqual([text, null]);
});
it("counts bonus and stock for one year", () => {
  expect(extra("", 1)).toBe(0);
  expect(extra("$5,000", 100000)).toBe(5000);
  expect(extra("10%", 100000)).toBe(10000);
  expect(extra("10-15%", 100000)).toBe(12500);
  expect(extra("$40,000 over 4 years", 100000)).toBe(10000);
  expect(extra("$1k per quarter", 100000)).toBe(4000);
  expect(extra("4-year grant of $40,000", 100000)).toBe(10000);
  expect(extra("$40,000 over 4 years, 1 year cliff", 100000)).toBe(10000);
  for (const text of ["$48,000 over 48 months", "48-month grant of $48,000", "$48,000 over four years", "4-year grant, 1-year cliff, $48,000", "$48,000 vesting over 4 years with a 12-month cliff", "$48,000, one year cliff, 4 year vesting", "$48,000 over 4 years, vesting monthly", "$48,000 over 4 years, quarterly vesting", "$1,000 a month for 12 months", "$1,000/month", "$1,000 / mo", "$3,000/quarter", "$12,000/yr", "$48,000/4 years"])
    expect([text, extra(text, 100000)]).toEqual([text, 12000]);
  for (const text of ["5000", "$5k", "$5,000 sign-on bonus", "About $5,000 a year", "5% annual target bonus", "5% of base salary", "$20,000 in RSUs, 4-year vesting"])
    expect([text, extra(text, 100000)]).toEqual([text, 5000]);
  expect(extra("2.5% per quarter", 100000)).toBe(10000);
  expect(extra("10% a year, paid quarterly", 100000)).toBe(10000);
  expect(extra("$8,000 annual bonus, paid quarterly", 100000)).toBe(8000);
  // Unclear amounts are left out.
  for (const text of ["4 years", "$40,000 vesting with a 1-year cliff", "$40,000, 12 month cliff", "$40,000 with a cliff of 1 year", "$40,000, vests slowly", "10% up to $5,000", "$5,000 or $8,000", "500 shares over 4 years", "$8,000 paid quarterly", "$20,000 annual bonus for 4 years", "$5,000 if targets are met", "Up to $5,000", "$.5k", "10% performance bonus and 5% retention bonus", "10% 5000", "$5,000 and 3000 retention", "$5,000 and $3,000", "$5,000 minus taxes", "$5,000 after 6 months", "$5,000 after 2 years", "$10,000 a year for 4 years", "$1,000 a month for 24 months", "$48,000 over 16 quarters", "10%, paid quarterly"])
    expect([text, extra(text, 100000)]).toEqual([text, null]);
  expect(extra("500 RSUs", 100000)).toBe(null);
  expect(extra("Discretionary", 100000)).toBe(null);
});
const job = (company: string, more: Partial<Job> = {}, terms: Terms = {}): Job => ({
  ...fresh(),
  id: company,
  company,
  ...more,
  terms,
});
it("uses the offered pay before the posted pay", () => {
  expect(money(job("A", { salary: "$100k" }))).toMatchObject({ total: 100000, posted: true });
  expect(money(job("A", { salary: "$100k" }, { pay: "$110k", bonus: "10%" }))).toMatchObject({
    total: 121000,
    posted: false,
  });
});
it("reads skills without mixing up similar words", () => {
  expect(skills("Java and JavaScript, React.js, C++ / C#, ASP.NET")).toEqual(
    expect.arrayContaining(["Java", "JavaScript", "React", "C++", "C#", ".NET"]),
  );
  expect(skills("JavaScript")).toEqual(["JavaScript"]);
  expect(skills("You react fast, excel in teams, go to market, and rest. Excel at details. GitHub")).toEqual(["GitHub"]);
  expect(skills("Python, Go, and Microsoft Excel")).toEqual(["Go", "Excel", "Python"]);
});
const post = "We need React, TypeScript, SQL and AWS.";
it("matches skills only when both sides say enough", () => {
  const j = job("A", { description: post });
  expect(fit(j, "React, PostgreSQL")).toEqual({ has: ["React", "SQL"], lacks: ["TypeScript", "AWS"] });
  expect(fit(j, "")).toBe(null);
  expect(fit(job("A", { description: "We need React." }), "React")).toBe(null);
});
it("reads sponsorship only when it is clear", () => {
  expect(["Yes", "Sponsorship available", "They will sponsor"].map(sponsored)).toEqual([true, true, true]);
  expect(["Sponsorship unavailable", "No sponsorship", "Doesn’t sponsor", "Not available"].map(sponsored)).toEqual(
    [false, false, false, false],
  );
  for (const text of ["", "Not sure", "Yes?", "May sponsor", "Sponsorship required", "Not guaranteed", "H1B", "Sponsorship", "Available in some cases"])
    expect([text, sponsored(text)]).toEqual([text, null]);
});
it("scores what is known and says why one is ahead", () => {
  const a = job("Fernway", { description: post, visa: "Yes" }, { pay: "$120k" }),
    b = job("Oakline", { description: post + " Docker, Kafka.", visa: "No" }, { pay: "$128k" });
  const rows = compare([a, b], "React TypeScript SQL AWS", evenly);
  expect(rows.map((r) => [r.score, r.known.length, r.asked])).toEqual([[98, 3, 5], [56, 3, 5]]);
  const v = verdict(rows);
  expect(v.title).toBe("Fernway is ahead of Oakline");
  expect(v.reasons).toEqual([
    "Fernway pays $8,000 less a year",
    "Fernway matches more of your skills (4 of 4, against 4 of 6)",
    "Only Fernway offers sponsorship",
  ]);
  expect(v.missing).toEqual([]);
  // Only pay matters now, so one fact is not a score.
  const only = { ...evenly, skills: 0, visa: 0, place: 0, growth: 0 };
  expect(compare([a, b], "", only).map((r) => r.score)).toEqual([null, null]);
});
it("does not name a winner when the jobs are scored on different things", () => {
  const a = job("Fernway", { visa: "Yes" }, { pay: "$120k" }),
    b = job("Oakline", { visa: "" }, { pay: "$100k", growth: "5" });
  const v = verdict(compare([a, b], "", evenly));
  expect(v.title).toBe("Not a fair comparison yet");
  expect(v.missing).toEqual(["room to grow for Fernway", "sponsorship for Oakline"]);
  expect(verdict(compare([a], "", evenly)).title).toBe("Too little is known to compare yet");
  expect(verdict(compare([], "", evenly)).missing).toEqual([]);
});
it("keeps one-time pay out of yearly pay and the score", () => {
  const a = job("Fernway", { visa: "Yes" }, { pay: "$120k", bonus: "$20k signing bonus" }),
    b = job("Oakline", { visa: "Yes" }, { pay: "$130k" });
  expect(money(a)).toMatchObject({ total: 120000, first: 140000 });
  expect(money(b)).toMatchObject({ total: 130000, first: 130000 });
  const rows = compare([a, b], "", evenly);
  expect(rows[1].score!).toBeGreaterThan(rows[0].score!);
  expect(verdict(rows).reasons).toEqual([
    "Oakline pays $10,000 more a year",
    "With one-time pay, Oakline pays $10,000 less in the first year",
  ]);
  const pay = (terms: Terms) => {
    const m = money(job("A", {}, { pay: "$100k", ...terms }))!;
    return [m.total, m.first];
  };
  expect(pay({ bonus: "10%", signing: "$20,000" })).toEqual([110000, 130000]);
  expect(pay({ stock: "$40,000 over 4 years" })).toEqual([110000, 110000]);
  for (const bonus of ["$5,000 sign-on", "$5,000 joining bonus", "$5,000 relocation", "One-time $5,000", "$5,000 retention bonus", "5% signing bonus", "$10,000 signing bonus over 2 years", "$5,000 over 12 months"])
    expect([bonus, pay({ bonus })]).toEqual([bonus, [100000, 105000]]);
  for (const bonus of ["$5,000", "5%", "$5,000 annual retention bonus", "5% target bonus"])
    expect([bonus, pay({ bonus })]).toEqual([bonus, [105000, 105000]]);
  expect(pay({ stock: "$5,000 one-time grant" })).toEqual([100000, 105000]);
  expect(pay({ stock: "One-time grant of $20,000 over 4 years" })).toEqual([105000, 105000]);
  // These say two different things, so they are not counted.
  expect(pay({ bonus: "$5,000 signing bonus a year" })).toEqual([100000, 100000]);
  expect(pay({ signing: "$5,000 a year" })).toEqual([100000, 100000]);
});
