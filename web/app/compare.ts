import type { Job } from "./jobs";
// What an offer, or a posting, says beyond the usual fields. All of it is optional.
export type Terms = Partial<
  Record<
    "pay" | "bonus" | "signing" | "stock" | "off" | "office" | "benefits" | "reply" | "place" | "growth",
    string
  >
>;
const units: [RegExp, number][] = [
  [/^h/i, 40 * 52],
  [/^d/i, 5 * 52],
  [/^w/i, 52],
  [/^m/i, 12],
  [/^[ya]/i, 1],
];
const unit =
  /^\s*(hr|yr)\b|(?:\/|\bper\b|\ban?\b)\s*(hour|hr|h|day|week|wk|month|mo|year|yr|annum)s?\b|\b(hourly|daily|weekly|monthly|yearly|annual(?:ly)?)\b/i;
const foreign =
  /[€£₹¥]|\b(?:CAD|AUD|NZD|SGD|EUR|GBP|INR|JPY|CNY|CHF|MXN|LPA|lakhs?)\b|\b(?:C|A|CA|AU|NZ|S)\$/i;
const twice = /\b(?:bi|semi)[ -]?(?:weekly|monthly|annual(?:ly)?)\b|\btwice\b|\bevery (?:other|two|2)\b/i;
// "monthly bonus" says how often the bonus is paid, not the salary.
const benefit =
  /\b(?:hourly|daily|weekly|monthly|quarterly|yearly|annual(?:ly)?)(?: [a-z-]+){0,2}? (?:bonus(?:es)?|stipends?|allowances?|commissions?|benefits?|reimbursements?|housing|equity|stock|incentives?|premiums?|credits?)\b/gi;
const joins = /[\d$,;()+]|\b(?:plus|and|with|includ\w+|excluding)\b/i;
// "Paid monthly" can mean each month's amount, or a yearly amount in parts.
const payout =
  /,? ?\b(?:paid|payable)(?: out)? (?:bi-?|semi-?)?(?:daily|weekly|monthly|quarterly)\b/gi;
// ".5k" is easy to misread.
const loosePoint = /(?:^|[^\d])\.\d/;
const partTime = /\bpart[ -]?time\b|(?<![\d.])(?!40\b)\d+(?:\.\d+)?\+?[ -]?(?:hours?|hrs?)\b/i;
// Only a limit, such as "up to $150k" or "$100k+", is not an amount.
const limit =
  /\b(?:up to|upto|max(?:imum)?|min(?:imum)?|under|below|over|above|less than|more than|at least|starting|starts|from|OTE|on[ -]target)\b|\d(?: ?k)?\+(?=\s|$)/i;
export type Pay = { low: number; high: number; hourly: boolean };
// Pay as dollars a year for full-time work. Null when the text does not say enough.
export function yearly(written: string): Pay | null {
  const text = written.replace(payout, "");
  if (foreign.test(text) || twice.test(text) || loosePoint.test(text) || partTime.test(text))
    return null;
  const all = [...text.matchAll(/(\$ ?)?(?<![\w.])(\d[\d,]*(?:\.\d+)?)(?: ?(k)\b)?/gi)];
  const at = Math.max(0, all.findIndex((m) => m[1])),
    first = all[at],
    next = all[at + 1];
  if (!first) return null;
  const end = (m: RegExpMatchArray) => m.index! + m[0].length;
  const between = next && text.slice(end(first), next.index);
  const range = next && /^[^\d$,;(]{0,12}?(?:-|–|—|\bto)\s*$/i.test(between);
  if (!range && limit.test(text)) return null;
  const last = range ? next : first;
  const said =
    // Only the words next to the amount say how often it is paid.
    text.slice(end(last)).replace(/^[\s,(]+/, " ").replace(benefit, "+").split(joins)[0].match(unit) ||
    (range && between.match(unit)) ||
    text.slice(0, first.index).replace(benefit, "+").split(joins).pop()!.match(unit);
  const word = said ? said.slice(1).find(Boolean) || said[0] : "";
  const number = (m: RegExpMatchArray) => +m[2].replace(/,/g, "");
  const thousands = (m: RegExpMatchArray) =>
    // In "120-150k" both numbers are thousands.
    number(m) * (m[3] || (last[3] && number(m) < 1000) ? 1000 : 1);
  const [low, high] = [thousands(first), thousands(last)].sort((a, b) => a - b);
  // "$55" alone could be anything, so it is not guessed.
  if (!word && low < (text === written ? 10000 : 40000)) return null;
  const times = word ? units.find(([r]) => r.test(word))![1] : 1;
  // Nobody is paid millions here, so the text means something else.
  if (!low || high * times > 3e6) return null;
  return { low: low * times, high: high * times, hourly: times === 2080 };
}
// A bonus or stock for one year: "$5,000", "10%" of the pay, or "$40,000 over 4 years".
// Every other word in it must be one of these, so an unusual sentence is never guessed.
const plain = new Set(
  "a an the of in is as and with for over across per each every year month quarter annual annually yearly monthly quarterly paid payable out bonus bonuses target performance cash sign signing on joining retention relocation guaranteed one time total worth value about around approx base salary pay my stock stocks rsu rsus equity grant grants award shares options vest vests vested vesting cliff usd".split(" "),
);
// Words for money that is paid once. It must not count as pay for every year.
const single = /\b(?:sign(?:ing)?|joining|relocation|one[ -]time)\b/i;
const again =
  /\b(?:per|a|each|every) (?:year|quarter|month)\b|\bannual|\b(?:year|quarter|month)ly\b/i;
export const extra = (written: string, pay: number) => read(written, pay)?.amount ?? null;
// The amount in the first year, whether it is paid once, and whether it ends after that year.
export function read(written: string, pay: number) {
  const words = ["one", "two", "three", "four", "five", "six"];
  const text = written
    .replace(/\b(one|two|three|four|five|six)(?=[ -]?(?:years?|yrs?)\b)/gi, (w) =>
      String(words.indexOf(w.toLowerCase()) + 1),
    )
    .replace(/ ?\/ ?(?:mo|month)\b/gi, " per month")
    .replace(/ ?\/ ?(?:qtr|quarter)\b/gi, " per quarter")
    .replace(/ ?\/ ?(?:yr|year)\b/gi, " per year")
    // "48 months" is 4 years.
    .replace(/\b(\d+)[ -]?(?:months?|mos?)\b/gi, (_, n) => +n / 12 + " years")
    // A cliff says when vesting starts, not how long it takes.
    .replace(/\b\d+(?:\.\d+)?[ -]?(?:years?|yrs?) cliff\b|\bcliff (?:of |is |at )?\d+(?:\.\d+)?[ -]?(?:years?|yrs?)\b/gi, "cliff")
    // How often stock vests does not change its total.
    .replace(/\b(?:monthly|quarterly|annual|yearly) (?=vest)/gi, "")
    .replace(/\b(vest\w*) (?:monthly|quarterly|annually|yearly|(?:each|every|per) (?:month|quarter|year))\b/gi, "$1");
  if (/^(?:no|none|n\/a|0)?$/i.test(text.trim())) return { amount: 0, once: false, ends: false };
  if (foreign.test(text) || twice.test(text) || loosePoint.test(text)) return null;
  const repeats = again.test(text);
  // "$5,000 signing bonus a year" says two different things.
  if (single.test(text) && repeats) return null;
  const once = single.test(text) || (/\bretention\b/i.test(text) && !repeats);
  // "10% a year, paid quarterly" is still 10% a year.
  const often = /\b(?:per|a|each) year\b|\bannual|\byearly\b/i.test(text)
    ? 1
    : /\bquarterly\b|\b(?:per|a|each|every) quarter\b/i.test(text)
      ? 4
      : /\bmonthly\b|\b(?:per|a|each|every) month\b/i.test(text)
        ? 12
        : 1;
  if (often > 1 && text.search(payout) >= 0) return null;
  const rest = text.replace(/\d[\d,.]*(?: ?k\b|[ -]?(?:years?|yrs?)\b)?/gi, " ").toLowerCase();
  if ((rest.match(/[a-z]+/g) || []).some((w) => !plain.has(w))) return null;
  const part = text.match(/(\d+(?:\.\d+)?)(?: ?(?:-|–|to) ?(\d+(?:\.\d+)?))? ?%/);
  // "10% up to $5,000" or "10% and 5%" needs a person to read it.
  if (part)
    return pay && !/\d/.test(text.replace(part[0], "")) && !/\$|\d ?(?:years?|yrs?)\b/i.test(text)
      ? { amount: (often * pay * (+part[1] + +(part[2] || part[1]))) / 200, once, ends: once }
      : null;
  const all = [
    ...text
      .replace(/\d+(?:\.\d+)?[ -]?(?:years?|yrs?)\b/gi, "")
      .matchAll(/(\$ ?)?(\d[\d,]*(?:\.\d+)?)(?: ?(k)\b)?/gi),
  ];
  const count = [...text.matchAll(/(\d+(?:\.\d+)?)[ -]?(?:years?|yrs?)\b/gi)].map((m) => +m[1]),
    over = text.match(/(?:over|\/|for|across) ?(\d+(?:\.\d+)?)[ -]?(?:years?|yrs?)\b/i),
    years = over ? +over[1] : (count[0] ?? 1);
  if (
    // The amount is the only number that is not a time.
    all.length !== 1 ||
    // Part of a year, or a time that is not in years or months.
    years < 1 ||
    /\d[ -]?(?:days?|weeks?|quarters?)\b/i.test(text) ||
    // "$10,000 a year for 4 years" or "after 2 years" is not a total to divide.
    (years > 1 &&
      (often > 1 || /\b(?:per|a|each|every) year\b|\bannual|\byearly\b/i.test(text))) ||
    (!over && new Set(count).size > 1) ||
    // Vesting over an unknown time says nothing about one year.
    (/\b(?:vest|cliff)/i.test(text) && !count.length) ||
    (!all[0][1] && /\b(?:shares?|units|options|rsus?)\b/i.test(text))
  )
    return null;
  const [m] = all;
  return {
    amount: (+m[2].replace(/,/g, "") * (m[3] ? 1000 : 1) * often) / years,
    once,
    // "Over 12 months" stops after the first year too.
    ends: years === 1 && (once || count.length > 0),
  };
}
export function money(j: Job) {
  const t = j.terms || {},
    // Pay from a posting is not an offer yet, so it is marked.
    posted = !t.pay?.trim(),
    pay = yearly(posted ? j.salary : t.pay!);
  if (!pay) return null;
  const base = (pay.low + pay.high) / 2,
    bonus = read(t.bonus || "", base),
    stock = read(t.stock || "", base),
    said = read(t.signing || "", base),
    // An amount for every year does not belong in the one-time field.
    signing = again.test(t.signing || "") ? null : said;
  // Each part, and whether it is paid in the first year only.
  const parts = [
    { name: "Bonus", text: t.bonus?.trim(), amount: bonus && bonus.amount, first: !!bonus && (bonus.once || bonus.ends) },
    { name: "Stock", text: t.stock?.trim(), amount: stock && stock.amount, first: !!stock && stock.ends },
    { name: "One-time bonus", text: t.signing?.trim(), amount: signing && signing.amount, first: true },
  ];
  const sum = (list: typeof parts) => list.reduce((n, x) => n + (x.amount || 0), 0);
  return {
    ...pay,
    posted,
    parts,
    // Pay that comes every year. This is what the score uses.
    total: Math.round(base + sum(parts.filter((x) => !x.first))),
    first: Math.round(base + sum(parts)),
  };
}
export const dollars = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
// Skills by name, with other ways to write them. Capital letters matter in the second list.
const loose = {
  JavaScript: "javascript|es6",
  TypeScript: "typescript",
  Python: "python",
  Java: "java",
  "C++": "c\\+\\+",
  "C#": "c#",
  ".NET": "(?:asp)?\\.net(?: core)?",
  Kotlin: "kotlin",
  PHP: "php",
  Ruby: "ruby(?: on rails)?",
  Scala: "scala",
  SQL: "sql",
  HTML: "html5?",
  CSS: "css3?",
  Angular: "angular(?:\\.?js)?",
  Vue: "vue(?:\\.?js)?",
  Svelte: "svelte",
  "Next.js": "next\\.?js",
  "Node.js": "node\\.?js",
  Django: "django",
  Flask: "flask",
  FastAPI: "fastapi",
  "Spring Boot": "spring ?boot",
  Laravel: "laravel",
  Redux: "redux",
  Tailwind: "tailwind(?: ?css)?",
  GraphQL: "graphql",
  "REST APIs": "rest(?:ful)? (?:apis?|services?|web services?)|restful",
  Microservices: "micro-?services?",
  PostgreSQL: "postgres(?:ql)?",
  MySQL: "mysql",
  "SQL Server": "(?:ms |microsoft )?sql server|t-sql",
  MongoDB: "mongo(?:db)?",
  Redis: "redis",
  Kafka: "kafka",
  Snowflake: "snowflake",
  Databricks: "databricks",
  Airflow: "airflow",
  AWS: "aws|amazon web services",
  Azure: "azure",
  "Google Cloud": "gcp|google cloud(?: platform)?",
  Docker: "docker",
  Kubernetes: "kubernetes|k8s",
  Terraform: "terraform",
  Ansible: "ansible",
  Jenkins: "jenkins",
  "CI/CD": "ci ?/ ?cd|continuous integration",
  GitHub: "github",
  Git: "git",
  Linux: "linux",
  Bash: "bash|shell scripting",
  Selenium: "selenium",
  Cypress: "cypress",
  Playwright: "playwright",
  Jest: "jest",
  Pytest: "pytest",
  "Unit testing": "unit tests?|unit testing",
  "Machine learning": "machine learning",
  "Deep learning": "deep learning",
  NLP: "nlp|natural language processing",
  LLMs: "llms?|large language models?|generative ai|genai",
  PyTorch: "pytorch",
  TensorFlow: "tensorflow",
  Pandas: "pandas",
  NumPy: "numpy",
  "scikit-learn": "scikit-?learn|sklearn",
  Tableau: "tableau",
  "Power BI": "power ?bi",
  Statistics: "statistics|statistical analysis",
  "Data analysis": "data analysis|data analytics",
  "Data modeling": "data model(?:l?ing|s)",
  ETL: "etl|elt",
  Figma: "figma",
  "User research": "user research|usability testing",
  Accessibility: "accessibility|wcag",
  Agile: "agile|scrum|kanban",
  Jira: "jira",
  Salesforce: "salesforce",
  SAP: "sap",
  ServiceNow: "servicenow",
  "Project management": "project management|pmp",
  "Product management": "product management",
  SEO: "seo",
  "Google Analytics": "google analytics",
  Photoshop: "photoshop",
  AutoCAD: "autocad",
  QuickBooks: "quickbooks",
  Accounting: "accounting|gaap",
  "Customer service": "customer (?:service|support)",
};
const exact = {
  React: "React(?:\\.?js|JS)?|REACT|react\\.?js",
  "React Native": "React Native|react native",
  Go: "Golang|golang|Go(?= ?[,/;)])",
  Rust: "Rust",
  Swift: "Swift",
  R: "R(?= ?(?:[,/;)]|programming|or Python|and Python))",
  Excel: "(?:MS |Microsoft )Excel|Excel(?! (?:in|at)\\b)",
  Spark: "(?:Apache )?Spark|PySpark|pyspark",
};
const rule = (words: string, flags = "") =>
  new RegExp(`(?<![\\w+#])(?:${words})(?![\\w+#])`, flags);
const known: [string, RegExp][] = [
  ...Object.entries(exact).map(([k, v]): [string, RegExp] => [k, rule(v)]),
  ...Object.entries(loose).map(([k, v]): [string, RegExp] => [k, rule(v, "i")]),
];
export const skills = (text: string) =>
  known.filter(([, words]) => words.test(text)).map(([name]) => name);
const databases = ["PostgreSQL", "MySQL", "SQL Server"];
// Skills the posting names, split by whether the resume names them too.
// With fewer than 3 there is too little to go on.
export function fit(j: Job, resume: string) {
  const wanted = skills(j.role + "\n" + j.description);
  if (!resume.trim() || !j.description.trim() || wanted.length < 3) return null;
  const mine = skills(resume);
  // Working with one of these databases is working with SQL.
  if (databases.some((x) => mine.includes(x))) mine.push("SQL");
  return {
    has: wanted.filter((x) => mine.includes(x)),
    lacks: wanted.filter((x) => !mine.includes(x)),
  };
}
// Whether the Sponsorship field is a clear yes or no.
export function sponsored(text: string) {
  if (/\?|\b(?:unsure|not sure|unknown|maybe|may|might|depends|ask|tbd|unclear|needs?|required?|guaranteed?|possibl[ey]|potential\w*|consider\w*|discuss\w*|limited|case|yet|pending|if|unless|could|would|some|sometimes)\b/i.test(text))
    return null;
  if (/\b(?:no|not|never|none|without|unable|cannot|unavailable|ineligible|refused?|denied|citizens? only)\b|n['’]t\b/i.test(text)) return false;
  // The word "sponsorship" alone is not an answer.
  return /\b(?:yes|available|offered|provided|offers?|provides?|sponsors|(?:will|can|do|does) sponsor|sponsored)\b/i.test(text)
    ? true
    : null;
}
export const factors = {
  pay: "Pay",
  skills: "Skills match",
  visa: "Sponsorship",
  place: "Location",
  growth: "Room to grow",
};
export type Factor = keyof typeof factors;
export type Weights = Record<Factor, number>;
export const levels = ["Ignore", "A little", "Important", "Most important"];
export const evenly = Object.fromEntries(Object.keys(factors).map((k) => [k, 2])) as Weights;
export type Row = {
  j: Job;
  money: ReturnType<typeof money>;
  fit: ReturnType<typeof fit>;
  visa: boolean | null;
  points: Partial<Weights>; // 0 to 100, only for what is known
  known: Factor[];
  asked: number;
  score: number | null;
};
// Scores what is known and leaves out the rest. Yearly pay is measured against the best paid.
export function compare(list: Job[], resume: string, weights: Weights): Row[] {
  const facts = list.map((j) => ({
    j,
    money: money(j),
    fit: fit(j, resume),
    visa: sponsored(j.visa),
  }));
  const best = Math.max(0, ...facts.map((f) => f.money?.total || 0));
  const used = (Object.keys(factors) as Factor[]).filter((k) => weights[k] > 0);
  return facts.map((f) => {
    const rating = (v?: string) => (v ? (+v - 1) * 25 : undefined);
    const all: Partial<Record<Factor, number | undefined>> = {
      pay: f.money ? (100 * f.money.total) / best : undefined,
      skills: f.fit
        ? (100 * f.fit.has.length) / (f.fit.has.length + f.fit.lacks.length)
        : undefined,
      visa: f.visa === null ? undefined : f.visa ? 100 : 0,
      place: rating(f.j.terms?.place),
      growth: rating(f.j.terms?.growth),
    };
    const known = used.filter((k) => all[k] !== undefined);
    const sum = known.reduce((n, k) => n + weights[k], 0);
    return {
      ...f,
      points: Object.fromEntries(known.map((k) => [k, all[k]])),
      known,
      asked: used.length,
      // One fact alone does not make a score.
      score:
        known.length > 1
          ? Math.round(known.reduce((n, k) => n + weights[k] * all[k]!, 0) / sum)
          : null,
    };
  });
}
// What the scores mean, in words. The two best are compared.
export function verdict(rows: Row[]) {
  const [a, b] = rows
    .filter((r) => r.score !== null)
    .sort((x, y) => y.score! - x.score!);
  if (!b)
    return {
      title: "Too little is known to compare yet",
      reasons: [] as string[],
      missing: gaps(rows),
    };
  const same = a.known.join() === b.known.join();
  // The same company can have two jobs here.
  const called = (r: Row) =>
    rows.filter((x) => x.j.company === r.j.company).length > 1 && r.j.role
      ? r.j.company + " (" + r.j.role + ")"
      : r.j.company;
  const [A, B] = [called(a), called(b)];
  const reasons: string[] = [];
  const both = (k: Factor) => a.known.includes(k) && b.known.includes(k);
  if (both("pay")) {
    const gap = a.money!.total - b.money!.total;
    reasons.push(
      Math.abs(gap) < 500
        ? "They pay about the same"
        : `${A} pays ${dollars(Math.abs(gap))} ${gap > 0 ? "more" : "less"} a year` +
            (a.money!.posted || b.money!.posted ? ", going by posted pay" : ""),
    );
    const early = a.money!.first - b.money!.first;
    if (Math.abs(early - gap) >= 500)
      reasons.push(
        "With one-time pay, " +
          (Math.abs(early) < 500
            ? "they pay about the same in the first year"
            : `${A} pays ${dollars(Math.abs(early))} ${early > 0 ? "more" : "less"} in the first year`),
      );
  }
  if (both("skills") && Math.abs(a.points.skills! - b.points.skills!) >= 5) {
    const of = (r: Row) =>
      `${r.fit!.has.length} of ${r.fit!.has.length + r.fit!.lacks.length}`;
    reasons.push(
      `${A} matches ${a.points.skills! > b.points.skills! ? "more" : "less"} of your skills (${of(a)}, against ${of(b)})`,
    );
  }
  if (both("visa") && a.visa !== b.visa)
    reasons.push(`Only ${a.visa ? A : B} offers sponsorship`);
  for (const [k, name] of [
    ["place", "location"],
    ["growth", "room to grow"],
  ] as const)
    if (both(k) && a.points[k] !== b.points[k])
      reasons.push(
        `You rated the ${name} ${a.points[k]! > b.points[k]! ? "higher" : "lower"} at ${A}`,
      );
  return {
    title: !same
      ? "Not a fair comparison yet"
      : a.score! - b.score! < 3
        ? `${A} and ${B} are about equal`
        : `${A} is ahead of ${B}`,
    reasons,
    missing: gaps(rows),
  };
}
// What each job still needs before all of them can be compared on the same things.
function gaps(rows: Row[]) {
  const wanted = [...new Set(rows.flatMap((r) => r.known))];
  return rows.flatMap((r) => {
    const names = (rows.length > 1 && wanted.length > 1 ? wanted : (["pay", "skills", "visa"] as Factor[]))
      .filter((k) => !r.known.includes(k))
      .map((k) => factors[k].toLowerCase());
    return names.length ? [names.join(", ") + " for " + r.j.company] : [];
  });
}
