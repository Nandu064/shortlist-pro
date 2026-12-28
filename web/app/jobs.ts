import type { Terms } from "./compare";
export const stages = [
  "Saved",
  "Ready to Submit",
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Closed",
];
// How a closed job ended, with the words shown when choosing one.
export const outcomes = {
  Rejected: "The company rejected me",
  "No reply": "I never heard back",
  Declined: "I declined their offer",
  Accepted: "I accepted their offer",
  Withdrawn: "I stopped applying",
};
export type Outcome = keyof typeof outcomes;
export const labels = {
  company: "Company",
  role: "Role",
  status: "Status",
  applied: "Date applied",
  deadline: "Closing date",
  interview: "Interview date",
  follow: "Follow-up",
  next: "Next action",
  priority: "Priority",
  fit: "Fit score",
  recruiter: "Recruiter",
  source: "Source",
  salary: "Salary / rate",
  location: "Location",
  visa: "Sponsorship",
  url: "Job link",
  resume: "Resume ID",
  resume_file: "Resume file",
  description: "Job description",
  notes: "Notes",
  outcome: "How it ended",
  reason: "Closing reason",
};
export type Key = keyof typeof labels;
export type Round = {
  date: string;
  type: string;
  people: string;
  questions: string;
  notes: string;
  feedback: string;
  done: boolean;
};
export type Job = Record<Key, string> & {
  id?: string;
  furthest?: string;
  nudged?: string;
  rounds?: Round[];
  terms?: Terms;
};
// Interviews still to come: each open round, and the job's own interview date
// unless a round is already on that day.
export function talks(j: Job) {
  const all = j.rounds || [],
    open = all
      .map((r, n) => ({ date: r.date, name: r.type || "Interview", n }))
      .filter((r) => r.date && !all[r.n].done);
  return j.interview && !all.some((r) => r.date === j.interview)
    ? [
        ...open,
        {
          date: j.interview,
          name: j.status === "Screening" ? "Screening call" : "Interview",
          n: -1,
        },
      ]
    : open;
}
export const keys = Object.keys(labels) as Key[];
export const dates = ["applied", "deadline", "interview", "follow"];
export const iso = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function day(offset = 0) {
  let d = new Date();
  d.setDate(d.getDate() + offset);
  return iso(d);
}
// Whole days since a date. Noon avoids clock changes.
export const since = (d: string) =>
  Math.round(
    (new Date(day() + "T12:00").getTime() - new Date(d + "T12:00").getTime()) /
      864e5,
  );
export const age = (j: Job) => {
  const n = j.status === "Applied" && j.applied ? since(j.applied) : -1;
  return n < 0 ? "" : n === 0 ? "today" : n + (n === 1 ? " day ago" : " days ago");
};
// Applied jobs that have been silent, longest first. Doing or putting off a
// follow-up starts the wait again.
export const silent = (list: Job[], wait: number) =>
  list
    .filter(
      (j) =>
        j.status === "Applied" &&
        j.applied &&
        !j.follow &&
        !talks(j).length &&
        since(j.applied) >= wait &&
        (!j.nudged || since(j.nudged) >= wait),
    )
    .sort((a, b) => a.applied.localeCompare(b.applied));
export const fresh = () =>
  ({
    ...Object.fromEntries(keys.map((k) => [k, ""])),
    status: "Applied",
    applied: day(),
  }) as Job;
// Jobs closed before this had a field of its own often say it in the reason.
const said: [Outcome, RegExp][] = [
  ["Accepted", /^(?:i )?accepted (?:the |their |this )?offer\b|\boffer accepted\b/i],
  ["Declined", /\b(?:declined|rejected|turned down)\b (?:the |their |this |an |my )?offer\b|\boffer (?:declined|turned down)\b/i],
  ["Rejected", /^(?:rejected|not selected)\b/i],
  ["No reply", /^(?:no response|no reply|ghosted)\b/i],
  ["Withdrawn", /^withdr[ae]w/i],
];
export function ending(j: Job): Outcome | "" {
  // "Not set" was chosen on purpose, so the reason is not read.
  if (j.status !== "Closed" || j.outcome === "Not set") return "";
  return j.outcome in outcomes
    ? (j.outcome as Outcome)
    : said.find(([, words]) => words.test(j.reason))?.[0] || "";
}
// What a badge says: the stage, or how a closed job ended.
export const standing = (j: Job) => ending(j) || j.status;
export const hadOffer = (j: Job) => ["Declined", "Accepted"].includes(ending(j));
const beforeApplying = (s: string) => stages.indexOf(s) < 2;
// How long a job that is not sent yet stays open. Only the last week is worth a mention.
export function closes(j: Job) {
  if (!beforeApplying(j.status) || !j.deadline) return "";
  const left = -since(j.deadline);
  if (left < 0) return "Closing date passed";
  if (left > 7) return "";
  return left === 0
    ? "Closes today"
    : left === 1
      ? "Closes tomorrow"
      : "Closes in " + left + " days";
}
export const expired = (j: Job) => closes(j) === "Closing date passed";
const inProgress = (s: string) => !beforeApplying(s) && s !== "Closed";
// Changing stage keeps the applied date honest: only a submitted job gets one.
// An outcome such as Rejected closes the job.
export function moveTo(j: Job, to: string): Job {
  const outcome = to in outcomes ? to : "",
    status = outcome ? "Closed" : to;
  let applied = j.applied;
  if (inProgress(status) && !applied) applied = day();
  if (beforeApplying(status) && applied === day()) applied = "";
  return { ...j, status, applied, outcome };
}
// Closing a job that was never submitted does not make it an application.
export const wasSent = (j: Job) =>
  inProgress(j.status) ||
  (j.status === "Closed" &&
    (!!j.applied || !["", "Withdrawn"].includes(ending(j))));
export const priorities = ["High", "Medium", "Low"];
export type Contact = {
  id?: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  notes: string;
};
// The same person can be written as Sam Lee or as Sam Lee <sam@example.com>.
export const person = (name: string) => {
  const all = name.trim().replace(/\s+/g, " ");
  return (all.replace(/ ?<[^<>]*>$/, "").replace(/^[ "']+|[ "']+$/g, "") || all).toLowerCase();
};
// Saved contacts, and everyone who is a recruiter on a job, with their jobs.
export function people(list: Job[], saved: Contact[]) {
  const all = new Map(
    saved.map((c) => [person(c.name), { ...c, jobs: [] as Job[] }]),
  );
  for (const j of list) {
    const key = person(j.recruiter);
    if (!key) continue;
    const known = all.get(key),
      [, name, email] = j.recruiter.trim().match(/^(.*?)\s*<([^<>@\s]+@[^<>\s]+)>$/) || [];
    // An address may be written on only some of the jobs.
    if (known && !known.id) known.email ||= email || "";
    if (!known)
      all.set(key, {
        name: (name || "").replace(/^["']+|["']+$/g, "") || j.recruiter.trim(),
        company: "",
        email: email || "",
        phone: "",
        notes: "",
        jobs: [],
      });
    all.get(key)!.jobs.push(j);
  }
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export const matches = (j: Job, query: string) => {
  const text = query.trim().toLowerCase();
  return [
    ...keys.map((k) => j[k]),
    ...(j.rounds || []).flatMap((r) => [r.type, r.people, r.questions, r.notes, r.feedback]),
    ...Object.values(j.terms || {}),
  ].some((v) => v.toLowerCase().includes(text));
};
const plain = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const employer = (s: string) =>
  plain(s).replace(/,?\s(inc|llc|ltd|corp)\.?$/, "");
const tracking =
  /^(utm_.*|gclid|fbclid|msclkid|ref|refid|trackingid|trk|src|source|gh_src|lever-source)$/i;
// The same posting is often shared with different tracking added to its link.
function posting(link: string) {
  try {
    const u = new URL(link.trim());
    if (!/^https?:$/.test(u.protocol)) return "";
    const rest = [...u.searchParams].filter(([k]) => !tracking.test(k)).sort();
    const path = u.pathname.replace(/\/+$/, "");
    // A bare address such as a careers home page is not one job.
    if (!path && !rest.length && !u.hash) return "";
    return (
      u.host.replace(/^www\./, "") +
      path +
      "?" +
      new URLSearchParams(rest) +
      u.hash
    );
  } catch {
    return "";
  }
}
// Another job with the same link, or the same company and role.
export function duplicate(j: Job, list: Job[]) {
  const link = posting(j.url),
    company = employer(j.company),
    role = plain(j.role);
  return list.find(
    (x) =>
      x.id !== j.id &&
      ((link && link === posting(x.url)) ||
        (company &&
          role &&
          company === employer(x.company) &&
          role === plain(x.role))),
  );
}
// The last day of this week, which starts on Monday.
export const sunday = () => day(6 - ((new Date().getDay() + 6) % 7));
// Applications per day for the latest weeks, oldest first. Each week starts on Monday.
export function habit(list: Job[], weeks: number) {
  const totals = new Map<string, number>(),
    end = -since(sunday());
  for (const { applied } of list) totals.set(applied, (totals.get(applied) || 0) + 1);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = day(end - 7 * (weeks - 1 - w) - 6 + d);
      return { date, total: totals.get(date) || 0 };
    }),
  );
}
// What needs doing, in the order it matters.
export const attention = {
  interviews: {
    name: "Interviews this week",
    has: (j: Job) =>
      talks(j).some((t) => t.date >= day() && t.date <= sunday()) &&
      !["Offer", "Closed"].includes(j.status),
  },
  overdue: {
    name: "Overdue follow-ups",
    has: (j: Job) => !!j.follow && j.follow < day() && j.status !== "Closed",
  },
  offers: {
    name: "Offers to decide",
    has: (j: Job) => j.status === "Offer",
  },
  closing: {
    name: "Closing within a week",
    has: (j: Job) => !!closes(j) && !expired(j),
  },
  submit: {
    name: "Saved jobs to submit",
    has: (j: Job) => beforeApplying(j.status) && !expired(j),
  },
  silent: {
    name: "No reply for 14 days or more",
    has: (j: Job) =>
      j.status === "Applied" && !!j.applied && since(j.applied) >= 14,
  },
};
export type Focus = keyof typeof attention;
// Saved jobs to send next: those that close soon, then ready ones, then by priority.
export const toSubmit = (list: Job[]) =>
  list
    .filter(attention.submit.has)
    .sort(
      (a, b) =>
        (closes(a) ? a.deadline : "9").localeCompare(
          closes(b) ? b.deadline : "9",
        ) ||
        stages.indexOf(b.status) - stages.indexOf(a.status) ||
        rank(a.priority) - rank(b.priority),
    );
const rank = (p: string) =>
  priorities.includes(p) ? priorities.indexOf(p) : priorities.length;
// Fewer applications than this say little about a resume.
export const enough = 10;
// One row for each resume, best first, with small samples after the rest.
export function scores(
  sent: Job[],
  resumes: { id: string; name: string }[],
  reached: (j: Job, stage: string) => boolean,
) {
  const row = (id: string, name: string, list: Job[]) => {
    const interviews = list.filter((j) => reached(j, "Interview")).length;
    return {
      id,
      name,
      sent: list.length,
      interviews,
      offers: list.filter((j) => reached(j, "Offer")).length,
      rate: list.length ? Math.round((100 * interviews) / list.length) : 0,
      few: list.length < enough,
    };
  };
  const known = resumes.map((r) => r.id);
  return {
    rows: resumes
      .map((r) => row(r.id, r.name, sent.filter((j) => j.resume === r.id)))
      .sort(
        (a, b) =>
          Number(a.few) - Number(b.few) ||
          (a.few ? 0 : b.rate - a.rate) ||
          b.sent - a.sent,
      ),
    none: row("", "No resume linked", sent.filter((j) => !known.includes(j.resume))),
  };
}
export type Event = { job: string; label: string; updated: number };
// The furthest stage a job is known to have reached, now or in its history.
export const furthest = (j: Job, events: Event[]) =>
  stages
    .slice(2, 6)
    .reverse()
    .find(
      (s) =>
        j.status === s ||
        (s === "Offer" && hadOffer(j)) ||
        events.some((e) => e.job === j.id && e.label.endsWith(" " + s)),
    ) || "Applied";
// The same, but empty for a job that was never submitted, even once it is closed.
export const progress = (j: Job, events: Event[]) => {
  const last = furthest(j, events);
  const sent =
    wasSent(j) ||
    (j.status === "Closed" &&
      (last !== "Applied" ||
        events.some((e) => e.job === j.id && e.label.endsWith(" Applied"))));
  return sent ? last : "";
};
// A reply is a screening call, an interview or an offer.
export const replied = (j: Job, events: Event[]) =>
  furthest(j, events) !== "Applied";
// Days from applying to the first reply, where both dates are known.
export function waits(list: Job[], events: Event[]) {
  return list
    .flatMap((j) => {
      // A job added or reopened after a reply has no known first date.
      const first = events
        .filter(
          (e) => e.job === j.id && /Screening|Interview|Offer/.test(e.label),
        )
        .sort((a, b) => a.updated - b.updated)[0];
      if (
        !j.applied ||
        !/^(Saved|Ready to Submit|Applied) → /.test(first?.label || "")
      )
        return [];
      const days =
        since(j.applied) - since(iso(new Date(first.updated * 1000)));
      return days < 0 ? [] : [days];
    })
    .sort((a, b) => a - b);
}
export const middle = (n: number[]) =>
  n.length % 2
    ? n[(n.length - 1) / 2]
    : Math.round((n[n.length / 2 - 1] + n[n.length / 2]) / 2);
export const percent = (part: number, all: number) =>
  all ? Math.round((100 * part) / all) + "%" : "–";
// Replies for each value of a field, such as source, most used first.
export function replies(list: Job[], key: Key, events: Event[]) {
  const groups = new Map<string, { name: string; all: number; got: number }>();
  for (const j of list) {
    const id = plain(j[key]),
      g = groups.get(id) || { name: j[key].trim(), all: 0, got: 0 };
    g.all++;
    if (replied(j, events)) g.got++;
    groups.set(id, g);
  }
  return [...groups.values()].sort((a, b) => b.all - a.all || b.got - a.got);
}
// "company" sorts up and "-company" sorts down. Empty values always go last.
export function sorted(list: Job[], sort: string) {
  if (!sort) return list;
  const key = sort.replace("-", "") as Key,
    turn = sort[0] === "-" ? -1 : 1;
  return [...list].sort((a, b) =>
    key === "status"
      ? turn * (stages.indexOf(a.status) - stages.indexOf(b.status))
      : !a[key] || !b[key]
        ? Number(!a[key]) - Number(!b[key])
        : turn * a[key].localeCompare(b[key], undefined, { sensitivity: "base" }),
  );
}
export const normal = (v: unknown) =>
  String(v)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export const aliases: Partial<Record<Key, string[]>> = {
  company: ["employer", "companyname", "client", "organization"],
  role: ["title", "jobtitle", "jobrole", "position", "job"],
  applied: ["date", "applicationdate", "applieddate", "appliedon", "applied"],
  deadline: ["deadline", "applyby", "applicationdeadline", "closeson"],
  follow: ["followupdate", "nextfollowup", "nextactiondate"],
  next: ["nextstep"],
  fit: ["fit"],
  resume_file: ["resumepdf", "resumeversion", "resume"],
  status: ["stage", "applicationstatus"],
  salary: ["salary", "rate"],
  notes: ["comments", "remarks"],
  url: ["url", "joburl", "link"],
  recruiter: ["recruitername"],
  visa: ["visa"],
  outcome: ["outcome", "result"],
};
function readStage(s: string) {
  const i = [
    /saved|wishlist|not applied/i,
    /^ready|to submit/i,
    /applied|submitted|pending|waiting/i,
    /screen|phone/i,
    /interview|technical/i,
    /offer|accepted|hired/i,
    /closed|reject|withdr|declin|no response|no reply|ghosted/i,
  ].findIndex((r) => r.test(s));
  return stages[i] || "";
}
export function convert(
  row: unknown[],
  mapping: Record<Key, number>,
  head: unknown[] = [],
) {
  const j = fresh(),
    extra: string[] = [];
  for (let k of keys) {
    let v = row[mapping[k]] ?? "",
      s = String(v).trim();
    if (dates.includes(k) && s) {
      const d =
        v instanceof Date
          ? v
          : new Date(/^\d{4}-\d\d-\d\d$/.test(s) ? s + "T12:00" : s);
      if (isNaN(d.getTime()) || typeof v === "number") {
        extra.push(labels[k] + " " + s);
        s = "";
      } else s = iso(d);
    }
    j[k] = s;
  }
  j.priority =
    priorities.find((p) => p.toLowerCase() === j.priority.toLowerCase()) ||
    j.priority;
  // Only known outcomes fit the field. Other words stay in Notes.
  if (j.outcome) {
    const known = [...Object.keys(outcomes), "Not set"].find((x) => normal(x) === normal(j.outcome));
    if (!known) extra.push(labels.outcome + ": " + j.outcome);
    j.outcome = known || "";
  }
  const original = j.status,
    stage = readStage(original);
  if (!stage && original) extra.push("Original status " + original);
  j.status = stage || (j.applied ? "Applied" : "Saved");
  if (j.status === "Closed" && !j.reason && !/^closed$/i.test(original))
    j.reason = original;
  // Columns without a field of their own are kept in Notes instead of being lost.
  const used = Object.values(mapping);
  head.forEach((h, i) => {
    const v = row[i],
      s = v instanceof Date ? iso(v) : String(v ?? "").trim();
    if (!s || used.includes(i) || !String(h).trim()) return;
    if (normal(h) === "furtheststage") j.furthest = readStage(s);
    else if (s !== j.resume_file) extra.push(String(h).trim() + ": " + s);
  });
  if (j.url && !/^https?:\/\//.test(j.url)) {
    extra.push(j.url);
    j.url = "";
  }
  j.notes = [j.notes, ...extra].filter(Boolean).join("\n");
  return j;
}
export function demo() {
  return ["Stripe", "Figma", "Linear", "Notion", "Vercel", "Dropbox"].map(
    (company, i) => ({
      ...fresh(),
      company,
      role: [
        "Frontend Engineer",
        "Full Stack Engineer",
        "Product Engineer",
        "React Developer",
        "UI Engineer",
        "Frontend Engineer",
      ][i],
      status: ["Interview", "Applied", "Screening", "Offer", "Applied", "Closed"][i],
      applied: day(-[8, 5, 2, 12, 1, 17][i]),
      source: i % 2 ? "Referral" : "LinkedIn",
      interview: i === 0 ? day() : i === 2 ? day(1) : "",
      follow: i === 1 ? day() : i === 4 ? day(3) : "",
    }),
  );
}
