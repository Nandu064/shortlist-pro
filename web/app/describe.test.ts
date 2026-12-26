import { it, expect } from "vitest";
import { describe, fromPage } from "./describe";
it("reads clearly stated details", () => {
  expect(
    describe(`Senior Frontend Engineer
Northwind · Austin, TX (Hybrid)
About Northwind
We raised $40M last year.
The base pay is $120,000 - $150,000 per year.
We are unable to provide visa sponsorship for this role.`),
  ).toEqual({
    role: "Senior Frontend Engineer",
    company: "Northwind",
    location: "Austin, TX (Hybrid)",
    salary: "$120,000 - $150,000 per year",
    visa: "No sponsorship",
  });
  expect(
    describe(`Job Title: Data Analyst\r
Company: Fernway Labs
Location: Remote, US
Pay range: $45 to $55/hr
Visa sponsorship is available.`),
  ).toEqual({
    role: "Data Analyst",
    company: "Fernway Labs",
    location: "Remote, US",
    salary: "$45 to $55/hr",
    visa: "Sponsorship available",
  });
  expect(describe("Product Designer at Bluebird")).toEqual({
    role: "Product Designer",
    company: "Bluebird",
  });
  expect(describe("Pays $60 per hour")).toEqual({ salary: "$60 per hour" });
  expect(describe("Range: $90k–$110k")).toEqual({ salary: "$90k–$110k" });
});
it("starts a job from a page", () => {
  const url = "https://jobs.example.com/1";
  expect(fromPage(" Data  Analyst at Fernway ", url)).toEqual({
    role: "Data Analyst",
    company: "Fernway",
    url,
  });
  expect(fromPage("Frontend Engineer | Northwind", url).role).toBe("Frontend Engineer");
  expect(fromPage("Open positions", "javascript:alert(1)")).toEqual({
    role: "Open positions",
    company: "",
    url: "",
  });
});
it("keeps other offers apart from pay and sponsorship", () => {
  const both = "We cannot offer relocation assistance, but visa sponsorship is available.";
  expect(describe(both)).toEqual({ visa: "Sponsorship available" });
  expect(describe("No relocation and visa sponsorship is available.").visa).toBe(
    "Sponsorship available",
  );
  expect(
    describe("Sponsorship is available in Canada. We do not sponsor visas in the US."),
  ).toEqual({});
  const base = "$120,000-$150,000 per year";
  expect(
    describe(`We offer a $5,000-$10,000 signing bonus and a base salary of ${base}.`),
  ).toEqual({ salary: base });
  expect(describe(`Bonus of $5,000 to $10,000 per year, base pay ${base}`).salary).toBe(base);
  expect(describe("The salary is $90,000 - $110,000, plus a bonus.").salary).toBe(
    "$90,000 - $110,000",
  );
  expect(describe("Manage budgets from $5,000 to $10,000.")).toEqual({});
});
it("finds the role anywhere in the heading", () => {
  const role = "Senior Software Engineer";
  expect(describe(`Northwind · ${role} · Austin, TX\nAbout Northwind`)).toEqual({
    role,
    company: "Northwind",
    location: "Austin, TX",
  });
  expect(describe(`${role} | Northwind`).role).toBe(role);
  expect(describe(`${role} at Northwind · Austin, TX`)).toEqual({
    role,
    company: "Northwind",
    location: "Austin, TX",
  });
});
it("does not take a section for the company", () => {
  const head = "Senior Software Engineer\nAbout Engineering\nAbout Northwind";
  expect(describe(head).company).toBeUndefined();
  expect(describe(head + "\nWhy join Northwind?").company).toBe("Northwind");
  expect(describe(head + "\nNorthwind is hiring.").company).toBe("Northwind");
});
it("reads pay that is wrapped over two lines", () => {
  const pay = (text: string) => describe(text).salary;
  const all = "$120,000 - $150,000 per year";
  expect(pay("The base salary is $120,000 -\n$150,000 per year.")).toBe(all);
  expect(pay("The base salary is $120,000 - $150,000\r\nper year.")).toBe(all);
  expect(pay("Salary: $120,000 -\n$150,000 per year.")).toBe(all);
  expect(pay("Salary: $120,000\nHealth insurance: $500 per month")).toBe("$120,000");
  expect(pay("Health insurance: $500 per month\nBonus: $5,000 per year")).toBeUndefined();
  expect(pay("Pay is $40\nto $50 per hour.")).toBe("$40 to $50 per hour");
  expect(pay("The base salary is $120,000\n- $150,000 per year.")).toBeUndefined();
  expect(pay("- Pay: $120,000 per year\n- $5,000 signing bonus")).toBe("$120,000 per year");
});
it("reads the answer to a sponsorship label", () => {
  const visa = (text: string) => describe(text).visa;
  for (const text of [
    "Visa sponsorship available: No",
    "Visa sponsorship offered: No",
    "Visa sponsorship available? No.",
    "Sponsorship: Not available",
    "Sponsorship - None",
    "Visa sponsorship available\nNo",
    "We do not\noffer visa sponsorship.",
    "We cannot\r\nprovide visa sponsorship.",
    "We don’t offer visa sponsorship.",
    "We can’t provide visa sponsorship.",
  ])
    expect(visa(text)).toBe("No sponsorship");
  for (const text of [
    "Visa sponsorship available: Yes",
    "Sponsorship: Available",
    "We offer H1B visa sponsorship.",
    "We can sponsor work visas.",
    "Visa sponsorship is offered? Yes",
    "Visa sponsorship is available\nNorthwind is hiring",
  ])
    expect(visa(text)).toBe("Sponsorship available");
  for (const text of [
    "Visa sponsorship available: depends on the role",
    "Do you require sponsorship? Yes",
    "Visa sponsorship: Not guaranteed",
    "Visa sponsorship: Not yet decided",
    "Visa sponsorship: No decision yet",
    "Sponsorship may be available.",
    "We may offer visa sponsorship.",
    "We do not, at this time, offer visa sponsorship.",
    "We cannot guarantee visa sponsorship.",
    "We offer visa sponsorship in some cases.",
    "We provide visa advice to all applicants.",
    "We provide advice on sponsorship.",
    "Do you require visa sponsorship: Yes",
    "Will the candidate need sponsorship: No",
    "Will you need visa sponsorship? No",
  ])
    expect(visa(text)).toBeUndefined();
});
it("does not guess", () => {
  for (const text of [
    "",
    "We are looking for a great engineer.",
    "About the role\nAbout us\nAbout You",
    "We raised $40M and gave out a $500 bonus.",
    "Will you now or in the future require sponsorship?",
    "Our team works at speed.",
    "The company sponsors local events.",
  ])
    expect(describe(text)).toEqual({});
  const no = "No sponsorship";
  expect(describe("Must be authorized to work without sponsorship.").visa).toBe(no);
  expect(describe("Sponsorship is not available.").visa).toBe(no);
  expect(describe("We do not offer H1B sponsorship.").visa).toBe(no);
});
it("stays quick on very long text", () => {
  const start = Date.now();
  describe("no sponsor A a, $1,1 ".repeat(20000));
  expect(Date.now() - start).toBeLessThan(500);
});
