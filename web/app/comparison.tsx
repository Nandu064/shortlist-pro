import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { Button as B } from "./button";
import { api } from "./api";
import {
  compare,
  dollars,
  evenly,
  factors,
  levels,
  verdict,
  type Factor,
  type Row,
  type Terms,
  type Weights,
} from "./compare";
import { day, standing, type Job } from "./jobs";
const unknown = <span className="unsure">Not sure</span>;
const ratings = ["Poor", "Fair", "OK", "Good", "Great"];
// Offers fill the page by themselves. Any other job can be added.
export default function Comparison({
  jobs,
  picked,
  pick,
  resumes,
  busy,
  fmt,
  head,
  badge,
  open,
  save,
  end,
}: {
  jobs: Job[];
  picked: string[] | null; // null means every current offer
  pick: (ids: string[] | null) => void;
  resumes: { id: string; name: string; version: number }[];
  busy: boolean;
  fmt: (date: string) => string;
  head: (j: Job) => React.ReactNode;
  badge: (words: string) => React.ReactNode;
  open: (j: Job) => void;
  save: (j: Job) => void;
  end: (j: Job, outcome: "Accepted" | "Declined") => void;
}) {
  const [weights, weigh] = useState<Weights>(evenly),
    [chosen, choose] = useState("");
  useEffect(() => {
    try {
      const kept = JSON.parse(localStorage.weights);
      weigh(
        Object.fromEntries(
          Object.keys(evenly).map((k) => [
            k,
            [0, 1, 2, 3].includes(kept[k]) ? kept[k] : 2,
          ]),
        ) as Weights,
      );
    } catch {
      // Nothing was chosen on this device yet.
    }
  }, []);
  const resume = resumes.find((r) => r.id === chosen) || resumes[0];
  const words = useQuery<{ text: string }>({
    queryKey: ["resume", resume?.id],
    queryFn: () => api("resumes/" + resume.id + "/text"),
    enabled: !!resume,
    staleTime: Infinity,
  });
  const offers = jobs.filter((j) => j.status === "Offer"),
    list = picked
      ? picked.flatMap((id) => jobs.find((j) => j.id === id) || [])
      : offers,
    ids = list.map((j) => j.id!),
    others = jobs.filter((j) => !ids.includes(j.id!)),
    text = words.data?.text || "",
    rows = compare(list, text, weights),
    best = verdict(rows);
  const rate = (r: Row, k: "place" | "growth", name: string) => (
    <select
      aria-label={"Rate the " + name + " at " + r.j.company}
      value={r.j.terms?.[k] || ""}
      disabled={busy}
      onChange={(e) =>
        save({ ...r.j, terms: { ...r.j.terms, [k]: e.target.value } })
      }
    >
      <option value="">Rate it</option>
      {ratings.map((x, i) => (
        <option key={x} value={i + 1}>
          {x}
        </option>
      ))}
    </select>
  );
  const term = (r: Row, k: keyof Terms) => r.j.terms?.[k]?.trim();
  function pay(r: Row) {
    if (!r.money) {
      const said = term(r, "pay") || r.j.salary;
      return (
        <>
          {unknown}
          {said && (
            <small>
              “{said}” can’t be read as US dollars a year. Try “$60 an hour”.
            </small>
          )}
        </>
      );
    }
    const { low, high, hourly, posted, parts, total } = r.money;
    return (
      <>
        <b className="figure">{dollars(total)}</b>
        <small>{weights.pay ? "Used in your score" : "Not used in your score"}</small>
        <small>
          {posted ? "Posted pay, not an offer" : "Offered pay"}:{" "}
          {low === high ? dollars(low) : dollars(low) + " to " + dollars(high)}
          {hourly && " (40 hours a week, all year)"}
        </small>
        {added(parts.filter((x) => !x.first))}
      </>
    );
  }
  const added = (parts: NonNullable<Row["money"]>["parts"]) =>
    parts.map(
      (x) =>
        x.text && (
          <small key={x.name}>
            {x.name}: {x.amount === null ? x.text + ", not counted" : dollars(x.amount)}
          </small>
        ),
    );
  function firstYear(r: Row) {
    if (!r.money) return unknown;
    const { total, first, parts } = r.money;
    return (
      <>
        {first === total ? "Same as yearly pay" : <b className="figure">{dollars(first)}</b>}
        {first !== total && <small>Not used in your score</small>}
        {added(parts.filter((x) => x.first))}
      </>
    );
  }
  function skills(r: Row) {
    if (!r.fit)
      return (
        <>
          {unknown}
          <small>
            {!resume
              ? "Upload a resume first"
              : words.isLoading
                ? "Reading your resume…"
                : !text.trim()
                  ? "Your resume has no readable text"
                  : !r.j.description.trim()
                    ? "Add the job description"
                    : "The description names too few known skills"}
          </small>
        </>
      );
    const { has, lacks } = r.fit;
    return (
      <>
        <b className="figure">
          {has.length} of {has.length + lacks.length}
        </b>
        <details>
          <summary>See skills</summary>
          {!!has.length && (
            <small>
              <b>In your resume:</b> {has.join(", ")}
            </small>
          )}
          {!!lacks.length && (
            <small>
              <b>Not found:</b> {lacks.join(", ")}
            </small>
          )}
        </details>
      </>
    );
  }
  const lines: [string, (r: Row) => React.ReactNode][] = [
    [
      "Your score",
      (r) =>
        r.score === null ? (
          <>
            {unknown}
            <small>Needs at least 2 known things</small>
          </>
        ) : (
          <>
            <b className="big">{r.score}</b>
            <small>
              Based on {r.known.length} of {r.asked}
            </small>
          </>
        ),
    ],
    ["Yearly pay", pay],
    ["First-year pay", firstYear],
    ["Skills match", skills],
    [
      "Sponsorship",
      (r) => (
        <>
          {r.visa === null ? unknown : r.visa ? "Yes" : "No"}
          {r.j.visa && !/^(?:yes|no|not sure)$/i.test(r.j.visa.trim()) && (
            <small>{r.j.visa}</small>
          )}
        </>
      ),
    ],
    [
      "Location",
      (r) => (
        <>
          {r.j.location || unknown}
          {rate(r, "place", "location")}
        </>
      ),
    ],
    [
      "Days in the office",
      (r) => {
        const n = term(r, "office");
        return !n ? unknown : n === "0" ? "None, remote" : n + " a week";
      },
    ],
    ["Room to grow", (r) => rate(r, "growth", "room to grow")],
    ["Paid time off", (r) => term(r, "off") || unknown],
    ["Benefits", (r) => term(r, "benefits") || unknown],
    [
      "Reply by",
      (r) => {
        const date = term(r, "reply");
        return !date ? (
          unknown
        ) : (
          <span className={date < day() ? "late" : ""}>{fmt(date)}</span>
        );
      },
    ],
  ];
  return (
    <>
      <section className="panel stack">
        <p>
          {offers.length
            ? "Your offers are filled in for you. Add any other job to compare it too."
            : "You have no open offers now. Add any jobs you want to compare."}
        </p>
        <div className="tools lineup">
          <select
            aria-label="Add a job to compare"
            value=""
            disabled={!others.length}
            onChange={(e) => pick([...ids, e.target.value])}
          >
            <option value="">Add a job…</option>
            {others.map((j) => (
              <option key={j.id} value={j.id}>
                {[j.company, j.role, standing(j)].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
          {picked && !!offers.length && (
            <B variant="outline" onClick={() => pick(null)}>
              Show only my offers
            </B>
          )}
          {resumes.length > 1 && (
            <label className="inline">
              Resume
              <select value={resume.id} onChange={(e) => choose(e.target.value)}>
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} · v{r.version}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </section>
      {list.length > 1 && (
        <section className="panel mint stack" aria-live="polite">
          <h2>{best.title}</h2>
          {!!best.reasons.length && (
            <ul className="reasons">
              {best.reasons.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          {!!best.missing.length && (
            <p>Still needed: {best.missing.join("; ")}.</p>
          )}
          <p>This is a guide. Only you know what the right choice is.</p>
        </section>
      )}
      {!!list.length && (
        <section className="panel stack">
          <h2>Side by side</h2>
          <div className="scroll">
            <table
              className="versus"
              style={{ "--jobs": list.length } as React.CSSProperties}
            >
              <thead>
                <tr>
                  <td />
                  {list.map((j) => (
                    <th scope="col" key={j.id}>
                      <button
                        className="drop"
                        aria-label={"Remove " + j.company + " from this page"}
                        title="Remove from this page"
                        onClick={() => pick(ids.filter((id) => id !== j.id))}
                      >
                        <X />
                      </button>
                      {head(j)}
                      {badge(standing(j))}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map(([name, show]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {rows.map((r) => (
                      <td key={r.j.id}>{show(r)}</td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">Next</th>
                  {list.map((j) => (
                    <td key={j.id}>
                      <div className="tools choices">
                        {j.status === "Offer" && (
                          <>
                            <B
                              disabled={busy}
                              aria-label={"Accept the offer from " + j.company}
                              onClick={() => end(j, "Accepted")}
                            >
                              <Check /> Accept
                            </B>
                            <B
                              variant="outline"
                              disabled={busy}
                              aria-label={"Decline the offer from " + j.company}
                              onClick={() => end(j, "Declined")}
                            >
                              Decline
                            </B>
                          </>
                        )}
                        <B
                          variant="ghost"
                          aria-label={"Edit details of " + j.company}
                          onClick={() => open(j)}
                        >
                          Edit details
                        </B>
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p>
            Skills are matched by name, on this device. Some may be missed when
            they are worded differently.
          </p>
        </section>
      )}
      {!!list.length && (
        <section className="panel stack">
          <h2>What matters to you</h2>
          <p>Your choices change the scores. They stay on this device.</p>
          <div className="fields">
            {(Object.keys(factors) as Factor[]).map((k) => (
              <label key={k}>
                {factors[k]}
                <select
                  value={weights[k]}
                  onChange={(e) => {
                    const next = { ...weights, [k]: +e.target.value };
                    weigh(next);
                    localStorage.weights = JSON.stringify(next);
                  }}
                >
                  {levels.map((x, i) => (
                    <option key={x} value={i}>
                      {x}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
