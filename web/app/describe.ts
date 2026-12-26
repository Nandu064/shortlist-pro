import type { Key } from "./jobs";
export type Hints = Partial<Record<Key, string>>;
const named: [Key, RegExp][] = [
  ["role", /^(?:job title|title|position|role)\s*[:–-]\s*(.+)$/i],
  ["company", /^(?:company|company name|employer|organization)\s*[:–-]\s*(.+)$/i],
  ["location", /^(?:job |work |office )?locations?\s*[:–-]\s*(.+)$/i],
  [
    "salary",
    /^(?:base )?(?:salary|pay|compensation|rate|hourly rate)(?: range)?\s*[:–-]\s*(.*\d.*)$/i,
  ],
];
const states =
  "AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY";
const place = new RegExp(
  `^(?:[A-Z][A-Za-z.' -]{1,30}, (?:${states})\\b(?: \\d{5})?(?:,? (?:USA|US|United States))?|Remote)(?: ?\\((?:Remote|Hybrid|On-?site)\\)|,? (?:US|USA|United States))?$`,
);
const jobTitle =
  /\b(?:engineer|developer|programmer|architect|manager|analyst|designer|scientist|administrator|consultant|specialist|coordinator|director|associate|assistant|technician|accountant|recruiter|nurse|teacher|writer|editor|intern|tester|lead)\b/i;
const amount = "\\$ ?\\d[\\d,]*(?:\\.\\d+)?[kK]?";
const per =
  "(?: ?(?:/|per |an? )(?:hour|hr|year|yr|annum|month|week)\\b| (?:hourly|annually|yearly)\\b)";
const range = new RegExp(
  `${amount}(?:${per})? ?(?:-|–|—|to) ?\\$? ?\\d[\\d,]*(?:\\.\\d+)?[kK]?(?:${per})?|${amount}\\+?${per}`,
);
const noVisa =
  /\b(?:unable|not able|not eligible|cannot|can't|can not|do not|does not|don't|doesn't|will not|won't|without|no)\b[^.\n]{0,60}\bsponsor|\bsponsorship\b[^.\n]{0,20}\b(?:not|un)\s?(?:be )?(?:available|offered|provided)/i;
const visa =
  /\bsponsorship (?:is |may be )?(?:available|offered|provided)|\b(?:we|will|can|do) (?:offer|provide|sponsor)\b[^.\n]{0,30}\b(?:visa|h-?1b|sponsorship)/i;
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
// The start of a job from another website's page title and address.
export function fromPage(title: string, link: string): Hints {
  const text = tidy(title.slice(0, 300)),
    { role, company } = describe(text);
  return {
    role: role || text,
    company: company || "",
    url: /^https?:\/\//i.test(link) ? link : "",
  };
}
// Suggests details that a job description clearly states. It runs in the
// browser, and leaves out anything it would have to guess.
export function describe(text: string): Hints {
  const lines = text.slice(0, 20000).split("\n").map(tidy).filter(Boolean),
    found: Hints = {};
  const add = (k: Key, v: string) => {
    if (!found[k] && v && v.length <= 100) found[k] = v;
  };
  for (const line of lines)
    for (const [k, pattern] of named) add(k, line.match(pattern)?.[1] || "");
  // The top of a posting often reads "Role at Company" or "Company · Place".
  const top = lines.slice(0, 6);
  for (const line of top) {
    const both = line.match(/^([^.:!?]{3,80}) at ([A-Z][^.:!?]{1,50})$/);
    if (both && jobTitle.test(both[1])) {
      add("role", both[1]);
      add("company", both[2]);
    }
    for (const part of line.split(/ [·•|] /)) if (place.test(part)) add("location", part);
  }
  const first = top[0] || "";
  if (first.length <= 80 && jobTitle.test(first) && !/[.:!?]$|\b(?:we|you|our|is|are)\b/i.test(first))
    add("role", first.split(/ [·•|] /)[0]);
  for (const line of lines) {
    const about = line.match(/^About ([A-Z][\w&.'-]*(?: [A-Z&][\w&.'-]*){0,3})$/);
    if (about && !/^(?:The|Us|You|Your|This|Our|Role|Job|Position|Company|Team)\b/i.test(about[1]))
      add("company", about[1]);
  }
  add("salary", text.slice(0, 20000).match(range)?.[0].trim() || "");
  if (noVisa.test(text)) add("visa", "No sponsorship");
  else if (visa.test(text)) add("visa", "Sponsorship available");
  return found;
}
