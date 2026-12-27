import { useState } from "react";
import { aliases, Contact, convert, ending, Job, Key, keys, labels, normal } from "./jobs";
import { Button } from "./button";
import type { WorkBook } from "@e965/xlsx";
export async function download(
  jobs: Job[],
  contacts: (Contact & { jobs: Job[] })[] = [],
) {
  const X = await import("@e965/xlsx"),
    wb = X.utils.book_new();
  X.utils.book_append_sheet(
    wb,
    X.utils.aoa_to_sheet([
      Object.values(labels),
      ...jobs.map((j) => keys.map((k) => (k === "outcome" ? ending(j) || j[k] : j[k]))),
    ]),
    "Application Tracker",
  );
  const rounds = jobs.flatMap((j) =>
    (j.rounds || []).map((r) => [
      j.company,
      j.role,
      r.date,
      r.type,
      r.people,
      r.questions,
      r.notes,
      r.feedback,
      r.done ? "Yes" : "No",
    ]),
  );
  if (rounds.length)
    X.utils.book_append_sheet(
      wb,
      X.utils.aoa_to_sheet([
        ["Company", "Role", "Date", "Type", "People", "Questions", "Preparation", "Feedback", "Done"],
        ...rounds,
      ]),
      "Interviews",
    );
  const offers = jobs
    .filter((j) => Object.values(j.terms || {}).some(Boolean))
    .map((j) => [
      j.company,
      j.role,
      ...(["pay", "bonus", "signing", "stock", "off", "office", "benefits", "reply", "place", "growth"] as const).map(
        (k) => j.terms![k] || "",
      ),
    ]);
  if (offers.length)
    X.utils.book_append_sheet(
      wb,
      X.utils.aoa_to_sheet([
        ["Company", "Role", "Offered pay", "Yearly bonus", "One-time bonus", "Stock", "Paid time off", "Office days a week", "Benefits", "Reply by", "Location rating (1 to 5)", "Growth rating (1 to 5)"],
        ...offers,
      ]),
      "Offers",
    );
  if (contacts.length)
    X.utils.book_append_sheet(
      wb,
      X.utils.aoa_to_sheet([
        ["Name", "Company", "Email", "Phone", "Notes", "Jobs"],
        ...contacts.map((c) => [
          c.name,
          c.company,
          c.email,
          c.phone,
          c.notes,
          c.jobs.map((j) => j.company).join(", "),
        ]),
      ]),
      "Contacts",
    );
  X.writeFile(wb, "Shortlist.xlsx");
}
export default function Importer({
  submit,
}: {
  submit: (items: Job[]) => void;
}) {
  const [book, set] = useState<WorkBook>(),
    [sheet, choose] = useState(""),
    [head, line] = useState(1),
    [rows, fill] = useState<unknown[][]>([]),
    [mapping, map] = useState({} as Record<Key, number>),
    [error, fail] = useState("");
  async function load(w: WorkBook, s: string, n: number) {
    const X = await import("@e965/xlsx");
    const r = X.utils.sheet_to_json<unknown[]>(w.Sheets[s], {
      header: 1,
      defval: "",
      range: n - 1,
    });
    set(w);
    choose(s);
    line(n);
    fill(r);
    map(
      Object.fromEntries(
        keys.map((k) => [
          k,
          (r[0] || []).findIndex((v) =>
            [normal(labels[k]), ...(aliases[k] || [])].includes(normal(v)),
          ),
        ]),
      ) as Record<Key, number>,
    );
  }
  const list = rows
    .slice(1)
    .map((r) => convert(r, mapping, rows[0]))
    .filter((j) => j.company);
  return (
    <>
      <h2>Import applications</h2>
      <p>Select a workbook or CSV. The original file stays unchanged.</p>
      <input
        type="file"
        accept=".xlsx,.csv,.xls"
        onChange={async (e) => {
          let f = e.target.files?.[0];
          if (!f) return;
          fail("");
          set(undefined);
          try {
            let X = await import("@e965/xlsx"),
              w = X.read(await f.arrayBuffer(), { cellDates: true, raw: true });
            await load(
              w,
              w.SheetNames.includes("Application Tracker")
                ? "Application Tracker"
                : w.SheetNames[0],
              1,
            );
          } catch {
            fail("Could not open this workbook. Try a CSV export.");
          }
        }}
      />
      {error}
      {book && (
        <>
          <div className="fields">
            <label>
              Worksheet
              <select
                value={sheet}
                onChange={(e) => load(book, e.target.value, 1)}
              >
                {book.SheetNames.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Header row
              <input
                type="number"
                min={1}
                value={head}
                onChange={(e) =>
                  load(book, sheet, Math.max(1, +e.target.value))
                }
              />
            </label>
          </div>
          <details>
            <summary>Check column mapping</summary>
            <div className="fields">
              {keys.map((k) => (
                <label key={k}>
                  {labels[k]}
                  <select
                    value={mapping[k]}
                    onChange={(e) => map({ ...mapping, [k]: +e.target.value })}
                  >
                    <option value={-1}>Ignore</option>
                    {rows[0]?.map((h, i) => (
                      <option value={i} key={i}>
                        {String(h)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
          <h3>{list.length} rows with a company</h3>
          {list.slice(0, 5).map((j, i) => (
            <p key={i}>
              {j.company} · {j.role} · {j.status} · {j.applied}
            </p>
          ))}
          <p>
            Jobs you already have are matched by link, or by company and role.
            Importing again fills in blanks and moves the stage forward, and
            never overwrites your edits. Columns without a match are kept in
            Notes. Check the date columns before importing.
          </p>
          <Button disabled={!list.length} onClick={() => submit(list)}>
            Import {list.length} jobs
          </Button>
        </>
      )}
    </>
  );
}
