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
