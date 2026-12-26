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
const amount = "\\$ ?\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?[kK]?";
const per =
  "(?: ?(?:/|per |an? )(?:hour|hr|year|yr|annum|month|week)\\b| (?:hourly|annually|yearly)\\b)";
const range = new RegExp(
  `${amount}(?:${per})? ?(?:-|–|—|to) ?\\$? ?\\d(?:[\\d,]*\\d)?(?:\\.\\d+)?[kK]?(?:${per})?|${amount}\\+?${per}`,
  "g",
);
const wage = /\b(?:salary|pay|pays|compensation|wages?|rate|range|base|earn)\b/i;
const extra =
  /\b(?:bonus(?:es)?|stipend|relocation|equity|stock|reimburse\w*|budget|revenue|funding|raised|sales|award|allowance|insurance|benefits?|tuition|401k?)\b/i;
const clause = /[.;:!?\n]\s|\n|,\s|\s(?:and|but|plus|however|though|although)\s/i;
// The first amount that is stated as pay, not as a bonus or something else.
function pay(pasted: string) {
  // A range can be wrapped over two lines.
  const text = pasted
    .replace(/([-–—]|\bto) *\r?\n\s*(?=\$|\d)/g, "$1 ")
    .replace(/ *\r?\n\s*(?=to \$ ?\d|(?:per|an?) (?:hour|year|month|week)\b)/g, " ");
  for (const m of text.matchAll(range)) {
    const at = m.index,
      before = text.slice(Math.max(0, at - 80), at),
      after = text.slice(at + m[0].length, at + m[0].length + 60).split(clause)[0],
      // A colon stays, so "Insurance: $500 per month" is not pay.
      lead = before.split(/[.;!?]\s|\n|,\s|\s(?:and|but|plus|however|though|although)\s/i).pop() || "";
    // Half of a range is worse than none.
    if (/\$ ?\d[\d,.]*[kK]?\s*(?:[-–—]|to)\s*$/.test(before)) continue;
    if (extra.test(lead) || extra.test(after)) continue;
    if (new RegExp(per).test(m[0]) || wage.test(before.split(/[.!?\n]\s|\n/).pop() || ""))
      return m[0].trim();
  }
  return "";
}
// Each part of a sentence is read alone, so "no relocation, but sponsorship is
// available" is not mistaken for a refusal. Mixed answers are left out.
const negative = /\b(?:no|not|never|without|cannot|unable|neither|nor)\b|n't\b/i;
const statement = /[.;:!?]\s|\n|\s(?:and|but|however|though|although)\s/i;
const unsure =
  /\b(?:may|might|could|would|if|unless|guarantee\w*|possibl[ey]|potential\w*|depend\w*|consider\w*|case|sometimes|usually|typically|generally|limited|certain|some|select|undecided|yet)\b/i;
// A label such as "Sponsorship available: No" is read by its answer.
const label =
  /\bsponsorship(?: ?(?:[:–-]|\n(?=(?:yes|no)\b))| (?:is )?(?:available|offered|provided) ?(?:[:?–-]|\n(?=(?:yes|no)\b)))\s*([^.,;!(\n]*)/gi;
function sponsors(pasted: string) {
  // A sentence can be wrapped over two lines, and don’t is often typed like this.
  const text = pasted
    .replace(/[’‘ʼ]/g, "'")
    .replace(/([^\s.!?:;]) *\r?\n *(?=[a-z])(?!(?:yes|no)\b)/g, "$1 ");
  const answers: string[] = [];
  const rest = text.replace(label, (_, answer: string, at: number) => {
    // "Do you require sponsorship: Yes" is about the applicant.
    const lead = text.slice(Math.max(0, at - 120), at).split(/[.!?\n]/).pop() || "";
    if (!/\b(?:you|your|applicants?|candidates?|requir\w*|need\w*)\b/i.test(lead))
      answers.push(answer.trim().toLowerCase());
    return "\n";
  });
  const sure = (end: RegExp) => rest.split(end).filter((x) => !unsure.test(x));
  const parts = sure(clause),
    no =
      answers.some((x) => /^(?:no|none|n\/a|unavailable|not (?:available|offered|provided|possible))$/.test(x)) ||
      parts.some((x) => noVisa.test(x)),
    yes =
      answers.some((x) => /^(?:yes|available|offered|provided)$/.test(x)) ||
      // Commas stay here, so "we do not, at this time, offer" is never a yes.
      sure(statement).some((x) => !negative.test(x) && visa.test(x));
  return no === yes ? "" : no ? "No sponsorship" : "Sponsorship available";
}
const noVisa =
  /\b(?:unable|not able|not eligible|cannot|can't|can not|do not|does not|don't|doesn't|will not|won't|without|no)\b[^.\n]{0,60}\bsponsor|\bsponsorship\b[^.\n]{0,20}\b(?:not|un)\s?(?:be )?(?:available|offered|provided)/i;
const visa =
  /\bsponsorship (?:is )?(?:available|offered|provided)\b|\b(?:offer|provide) (?:(?:visa|h-?1b|work|full) ){0,3}sponsorship\b|\b(?:we|will|can|do) sponsor (?:[\w-]+ ){0,2}(?:visas?|h-?1bs?)\b/i;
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
    for (const [k, pattern] of named) {
      const value = line.match(pattern)?.[1] || "";
      // The rest of this value is on the next line.
      if (!/(?:[-–—]|\bto)$/.test(value)) add(k, value);
    }
  // A labeled salary comes first.
  add("salary", pay(text.slice(0, 20000)));
  // The top of a posting often reads "Role at Company" or "Company · Place".
  const top = lines.slice(0, 6);
  for (const line of top) {
    for (const part of line.split(/ [·•|] /)) {
      const both = part.match(/^([^.:!?]{3,80}) at ([A-Z][^.:!?]{1,50})$/);
      if (both && jobTitle.test(both[1])) {
        add("role", both[1]);
        add("company", both[2]);
      }
      if (place.test(part)) add("location", part);
    }
  }
  // "Company · Role · Place" and "Role | Company" are both common.
  const first = (top[0] || "").split(/ [·•|] /).find((x) => jobTitle.test(x)) || "";
  if (first.length <= 80 && !/[.:!?]$|\b(?:we|you|our|is|are)\b/i.test(first))
    add("role", first);
  for (const line of lines) {
    const about = line.match(/^About ([A-Z][\w&.'-]*(?: [A-Z&][\w&.'-]*){0,3})$/);
    if (about && !/^(?:The|Us|You|Your|This|Our|Role|Job|Position|Company|Team)\b/i.test(about[1])) {
      // "About Engineering" looks the same, so the name must be used elsewhere.
      const name = about[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const used = new RegExp(`\\b(?:at|join|joining) ${name}(?!\\w)|(?:^|\\n)${name} is (?:hiring|looking)\\b`);
      if (
        top.some((x) => x.split(/ [·•|] /).includes(about[1])) ||
        used.test(lines.join("\n"))
      )
        add("company", about[1]);
    }
  }
  add("visa", sponsors(text.slice(0, 20000)));
  return found;
}
