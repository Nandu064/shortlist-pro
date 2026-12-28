"use client";
import { useEffect, useRef, useState } from "react";
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { create } from "zustand";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Bookmark,
  Copy,
  LayoutDashboard,
  BriefcaseBusiness,
  Columns3,
  CalendarDays,
  ChartNoAxesCombined,
  Files,
  Mail,
  Settings2,
  Plus,
  Reply,
  Scale,
  Upload,
  Download,
  Moon,
  Sun,
  Menu,
  PanelLeft,
  UserPlus,
  LogOut,
  ArrowRight,
  Send,
  Check,
  Search,
  X,
  Trash2,
  Users,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ChevronsUpDown,
  ChevronLeft,
  CalendarPlus,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { Button as B } from "./button";
import { api } from "./api";
import { GoogleButton, problems } from "./google";
import {
  demo,
  day,
  dates,
  labels,
  stages,
  outcomes,
  ending,
  standing,
  hadOffer,
  keys,
  fresh,
  moveTo,
  wasSent,
  matches,
  sorted,
  duplicate,
  age,
  silent,
  scores,
  enough,
  iso,
  furthest,
  progress,
  replied,
  replies,
  waits,
  middle,
  percent,
  attention,
  closes,
  people,
  person,
  type Contact,
  talks,
  type Round,
  habit,
  toSubmit,
  Focus,
  priorities,
  Job,
  Key,
} from "./jobs";
import Importer, { download } from "./importer";
import { useAsk } from "./ask";
import { describe, fromPage } from "./describe";
import { About, Intro } from "./welcome";
import Comparison from "./comparison";
import type { Terms } from "./compare";
type Resume = { id: string; name: string; version: number; updated: number };
type View = {
  id: string;
  name: string;
  q: string;
  stage: string;
  source: string;
  focus: Focus | "";
  sort: string;
};
type Data = {
  contacts?: Contact[];
  views: View[];
  job: Job[];
  resume: Resume[];
  goal: number;
  wait: number;
  event: { id: string; job: string; label: string; updated: number }[];
  inbox: {
    id: string;
    subject: string;
    sender: string;
    stage: string;
    hidden: boolean;
  }[];
};
const menu = [
  "Overview",
  "Applications",
  "Board",
  "Schedule",
  "Analytics",
  "Resumes",
  "Inbox",
  "Settings",
  "Contacts",
  "Compare",
];
// The last two came later. Their numbers are last, so the others keep theirs.
const places = [0, 1, 2, 9, 3, 4, 5, 8, 6, 7];
const icons = [
  LayoutDashboard,
  BriefcaseBusiness,
  Columns3,
  CalendarDays,
  ChartNoAxesCombined,
  Files,
  Mail,
  Settings2,
  Users,
  Scale,
];
const sections: [string, Key[]][] = [
  [
    "Job",
    ["company", "role", "status", "outcome", "url", "location", "salary", "source", "visa"],
  ],
  [
    "Dates and next step",
    ["applied", "deadline", "interview", "follow", "next", "priority", "fit"],
  ],
  ["Contact and resume", ["recruiter", "resume"]],
  ["Details", ["reason", "description", "notes"]],
];
// Enough to log a job in a few seconds. The rest is under "More details".
const quick: Key[] = ["company", "role", "url", "status", "outcome", "resume"];
const sorts = {
  "": "Sort: Latest changes",
  company: "Company A to Z",
  "-company": "Company Z to A",
  status: "Stage, first to last",
  "-status": "Stage, last to first",
  "-applied": "Newest applied",
  applied: "Oldest applied",
};
// Each page has its own address, such as /#board.
const pageAt = () => {
  const name = location.hash.slice(1).toLowerCase();
  return Math.max(
    0,
    menu.findIndex((m) => m.toLowerCase() === name),
  );
};
const useUI = create<{ page: number; go: (n: number) => void }>((set) => ({
  page: 0,
  go: (page) => set({ page }),
}));
const fmt = (d: string) =>
  !d
    ? ""
    : d === day()
      ? "Today"
      : d === day(1)
        ? "Tomorrow"
        : new Date(d + "T12:00").toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: d.slice(0, 4) === day().slice(0, 4) ? undefined : "numeric",
          });
// The same file is the browser tab icon.
const Logo = () => <img src="/icon.svg" alt="" />;
const title = (r: Resume) => r.name + " · v" + r.version;
const badge = (s: string) => (
  <span className={"badge " + s.split(" ")[0].toLowerCase()}>{s}</span>
);
const initials = (j: Job) => (
  <span className="logo">{j.company[0].toUpperCase()}</span>
);
const path = stages.slice(2, 6);
const steps = (j: Job, events: Data["event"]) => {
  const last = progress(j, events),
    text = last
      ? "Reached " + last
      : j.status === "Closed"
        ? "Never applied"
        : "Not applied yet";
  return (
    <span
      className={"path" + (j.status === "Closed" ? " over" : "")}
      role="img"
      aria-label={text}
      title={text}
    >
      {path.map((s) => (
        <i key={s} className={path.indexOf(s) <= path.indexOf(last as typeof s) ? "done" : ""} />
      ))}
    </span>
  );
};
const letters = (name: string) => {
  const words = name.split("@")[0].split(/[\s._-]+/).filter(Boolean);
  const pick = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return pick.map((w) => Array.from(w)[0].toUpperCase()).join("");
};
// An email that closes a job is a rejection.
const heard = (stage: string) => ({
  status: stage,
  outcome: stage === "Closed" ? "Rejected" : "",
});
const nobody: Contact = { name: "", company: "", email: "", phone: "", notes: "" };
// Interview rounds have their place in the list as n. Other dates have -1.
function tasks(j: Job) {
  if (j.status === "Closed") return [];
  return [
    ...(j.status === "Offer" ? [] : talks(j)).map((t) => ({
      ...t,
      j,
      k: "interview" as const,
    })),
    ...(j.follow
      ? [
          {
            j,
            k: "follow" as const,
            date: j.follow,
            name: j.next || "Follow up",
            n: -1,
          },
        ]
      : []),
    ...(j.status === "Offer" && j.terms?.reply
      ? [
          {
            j,
            k: "reply" as const,
            date: j.terms.reply,
            name: "Reply to the offer",
            n: -1,
          },
        ]
      : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
}
export type Session = {
  active: boolean;
  name: string;
  email: string;
  password: boolean;
  google_login: boolean;
  registered: boolean;
  upgrade: boolean;
  locked: boolean;
  admin: boolean;
  google: boolean;
  configured: boolean;
  mail: boolean; // the owner can turn Gmail and Calendar off
  ai: boolean;
};
export default function Tracker({ visitor }: { visitor?: Session }) {
  let [qc] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: 2 } } }),
  );
  return (
    <QueryClientProvider client={qc}>
      <App visitor={visitor} />
    </QueryClientProvider>
  );
}
function App({ visitor }: { visitor?: Session }) {
  const qc = useQueryClient(),
    { page, go } = useUI();
  const [who, setWho] = useState(nobody),
    [whoBefore, setWhoBefore] = useState(nobody),
    [find, setFind] = useState("");
  const [modal, setModal] = useState(""),
    [j, edit] = useState<Job>(fresh),
    [before, setBefore] = useState<Job>(j), // the form as it was opened
    [mini, collapse] = useState(false),
    [sort, order] = useState(""),
    [note, say] = useState(""),
    [busy, wait] = useState(false),
    // What the last message can undo.
    [past, remember] = useState({
      note: "",
      jobs: [] as Job[],
      events: [] as Data["event"],
    }),
    [dark, theme] = useState(false),
    [panel, slide] = useState(""), // "menu", "account" or closed
    [join, setJoin] = useState<boolean | null>(null),
    [ready, setReady] = useState(false), // The page works once this is true.
    [invite, setInvite] = useState(""),
    [copy, copied] = useState(false),
    [ai, answer] = useState(""),
    [q, search] = useState(""),
    [stage, filter] = useState(""),
    [source, setSource] = useState(""),
    [focus, setFocus] = useState<Focus | "">(""),
    [pg, turn] = useState(0),
    [picked, pick] = useState<string[]>([]),
    [lineup, setLineup] = useState<string[] | null>(null), // jobs to compare, or all offers
    [period, range] = useState("Daily");
  const { ask, cancel, asking, popup } = useAsk();
  const dialog = useRef<HTMLDivElement>(null),
    opener = useRef<HTMLElement | null>(null);
  const unsaved =
    (modal === "contact" && JSON.stringify(who) !== JSON.stringify(whoBefore)) ||
    (modal === "job" &&
    (keys.some((k) => (j[k] || "") !== (before[k] || "")) ||
      JSON.stringify(j.rounds || []) !== JSON.stringify(before.rounds || []) ||
      Object.keys({ ...j.terms, ...before.terms }).some(
        (k) =>
          (j.terms?.[k as keyof Terms] || "") !==
          (before.terms?.[k as keyof Terms] || ""),
      )));
  function open(name: string) {
    if (name) opener.current = document.activeElement as HTMLElement;
    setModal(name);
  }
  // Answers false when the person chooses to keep editing.
  async function close() {
    if (
      unsaved &&
      !(await ask({
        title: "Discard your changes?",
        detail: "What you typed in this form has not been saved.",
        yes: "Discard",
        no: "Keep editing",
        danger: true,
      }))
    )
      return false;
    open("");
    return true;
  }
  const auth = useQuery<Session>({
    queryKey: ["auth"],
    queryFn: () => api("session"),
    initialData: visitor,
  });
  const session = auth.data;
  const result = useQuery<Data>({
    queryKey: ["data"],
    queryFn: () => api("data"),
    enabled: !!session?.active && !session.locked,
    refetchInterval: 60000,
  });
  useEffect(() => {
    theme(localStorage.theme === "dark");
    // An invite link looks like /#invite=code. Remember it until it is needed.
    const link = new URLSearchParams(location.hash.slice(1)),
      code = link.get("invite");
    // The bookmark button opens /#save=title&url=address. It waits for sign-in.
    if (link.has("save")) sessionStorage.save = link;
    if (code) sessionStorage.invite = code;
    if (code || link.has("save")) {
      history.replaceState(null, "", location.pathname + location.search);
    }
    if (sessionStorage.invite) setJoin(true);
    setReady(true);
    go(pageAt());
    const problem = new URLSearchParams(location.search).get("problem");
    if (problem) {
      say(problems[problem] || problems.failed);
      history.replaceState(null, "", location.pathname);
    }
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);
  useEffect(() => {
    if (!note) return;
    let t = setTimeout(() => say(""), note.length > 60 ? 12000 : past.jobs.length ? 10000 : 5500);
    return () => clearTimeout(t);
  }, [note]);
  const inside = !!session?.active;
  useEffect(() => {
    if (inside)
      document.title = page ? menu[page] + " | Shortlist" : "Shortlist | Job search";
  }, [page, inside]);
  // Fill the form from a page saved with the bookmark button. Nothing is stored
  // until the person saves it.
  const loaded = !!result.data;
  useEffect(() => {
    if (!loaded || !sessionStorage.save) return;
    const page = new URLSearchParams(sessionStorage.save);
    sessionStorage.removeItem("save");
    show({
      ...moveTo(fresh(), "Saved"),
      ...fromPage(page.get("save") || "", page.get("url") || ""),
    });
  }, [loaded]);
  // Move into a pop-up when it opens, and back to where the person was after.
  useEffect(() => {
    if (!modal) return;
    const box = dialog.current;
    (box?.querySelector<HTMLElement>("input, select") || box)?.focus();
    return () => opener.current?.focus();
  }, [modal]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (asking()) return;
      if (e.key === "Escape" && !busy) {
        // Otherwise the same key press also closes the question it opens.
        if (modal) {
          e.preventDefault();
          close();
        }
        slide("");
      }
      if (e.key !== "Tab" || !dialog.current) return;
      const all = Array.from(
          dialog.current.querySelectorAll<HTMLElement>(
            "button, a[href], input, select, textarea",
          ),
        ).filter((x) => !x.matches(":disabled")),
        end = e.shiftKey ? all[0] : all[all.length - 1],
        at = document.activeElement;
      if (at !== end && dialog.current.contains(at)) return;
      e.preventDefault();
      (e.shiftKey ? all[all.length - 1] : all[0])?.focus();
    }
    function moved() {
      // An invite link opened in this tab only changes the address.
      if (/^#(invite|save)=/.test(location.hash)) return location.reload();
      const to = pageAt();
      if (to === page) return;
      cancel();
      if (!modal || !unsaved) return reset(to);
      // Stay here until the person has answered.
      location.hash = menu[page].toLowerCase();
      close().then((left) => left && navigate(to));
    }
    function leave(e: BeforeUnloadEvent) {
      if (unsaved) e.preventDefault();
    }
    window.addEventListener("keydown", key);
    window.addEventListener("hashchange", moved);
    window.addEventListener("beforeunload", leave);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", moved);
      window.removeEventListener("beforeunload", leave);
    };
  });
  // "touched" holds the jobs about to change, so the message can offer Undo.
  async function run(
    fn: () => Promise<unknown>,
    msg = "",
    touched: Job[] = [],
  ) {
    if (busy) return;
    const ids = touched.map((a) => a.id!),
      old = {
        note: msg,
        jobs: result.data?.job.filter((a) => ids.includes(a.id!)) || [],
        events: result.data?.event.filter((e) => ids.includes(e.job)) || [],
      };
    wait(true);
    say("");
    try {
      await fn();
      remember(old);
      if (msg) say(msg);
      await qc.invalidateQueries();
    } catch (e) {
      say((e as Error).message);
      // Another device may have changed something, so show what is saved.
      qc.invalidateQueries();
    } finally {
      wait(false);
    }
  }
  function change(
    path: string,
    method = "POST",
    body?: unknown,
    msg = "Saved",
    touched: Job[] = [],
  ) {
    return run(
      async () => {
        await api(path, method, body);
        open("");
      },
      msg,
      touched,
    );
  }
  const undoable = !!note && note === past.note && !!past.jobs.length;
  const lost = auth.error || result.error;
  const notice = (note || busy || lost) && (
    <div role="status" className="toast">
      {busy
        ? "Working…"
        : undoable ? (
            <>
              {note}{" "}
              <button
                onClick={() =>
                  change("jobs/restore", "POST", past, "Change undone")
                }
              >
                Undo
              </button>
            </>
          ) : note || (
            <>
              Connection lost or session expired. Trying again…{" "}
              <button onClick={() => location.reload()}>Reload</button>
            </>
          )}
    </div>
  );
  // A failed refresh keeps the page, so nothing being typed is lost.
  if (lost && (!session || (session.active && !session.locked && !result.data)))
    return (
      <center className="mt-24">
        Connection lost or session expired.{" "}
        <B onClick={() => location.reload()}>Reload</B>
      </center>
    );
  if (!session || (session.active && !session.locked && !result.data))
    return <center className="mt-24">Opening Shortlist…</center>;
  if (!session.active) {
    const joining =
      !session.upgrade && (join ?? !session.registered);
    return (
      <main className="welcome">
        <div className="hero">
        <Intro />
        <form
          method="post"
          key={String(joining)}
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api(joining ? "register" : "login", "POST", form);
              qc.removeQueries({ queryKey: ["data"] });
            });
          }}
        >
          <h2>{joining ? "Create your account" : "Sign in to Shortlist"}</h2>
          {(session.upgrade || joining) && (
            <p>
              {session.upgrade
                ? "Accounts now use an email. Enter your email and your current password to keep your workspace."
                : "Your jobs and resumes are visible only to you"}
            </p>
          )}
          {joining && (
            <label>
              Your name
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="email"
            />
          </label>
          <label>
            Password
            <input
              name="password"
              required
              minLength={10}
              type="password"
              placeholder="At least 10 characters"
              autoComplete={joining ? "new-password" : "current-password"}
            />
          </label>
          <B disabled={busy || !ready}>
            {joining ? "Create account" : "Sign in"} <ArrowRight />
          </B>
          {!session.upgrade && (
            <B
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setJoin(!joining)}
            >
              {joining
                ? "Already have an account? Sign in"
                : "New here? Create an account"}
            </B>
          )}
          {session.configured && !session.upgrade && (
            <>
              <span className="or">or</span>
              <GoogleButton href="/api/google/login">
                Continue with Google
              </GoogleButton>
            </>
          )}
          <p className="fine">
            {joining || session.upgrade || session.configured
              ? "By continuing, you agree to the "
              : "Read the "}
            <a href="/terms">Terms</a> and <a href="/privacy">Privacy Policy</a>.
          </p>
        </form>
        </div>
        <About />
        {notice}
      </main>
    );
  }
  if (session.locked)
    return (
      <div className="login">
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const form = Object.fromEntries(new FormData(e.currentTarget));
            run(async () => {
              await api("invite", "POST", form);
              sessionStorage.removeItem("invite");
            }, "Welcome to Shortlist");
          }}
        >
          <strong>
            <Logo /> Shortlist
          </strong>
          <h1>One last step</h1>
          <p>
            Your account is ready, {session.name || session.email}. Enter your
            invite code to open your tracker. You only need it once.
          </p>
          <label>
            Invite code
            <input
              name="code"
              required
              maxLength={200}
              defaultValue={sessionStorage.invite || ""}
              autoComplete="off"
            />
          </label>
          <B disabled={busy}>
            Open my tracker <ArrowRight />
          </B>
          <B
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await api("logout", "POST");
                qc.clear();
                location.reload();
              })
            }
          >
            Sign out
          </B>
          <p className="fine">
            No code? Ask the person who runs this website. Unused accounts are
            deleted after about 7 days.
          </p>
        </form>
        {notice}
      </div>
    );
  const data = result.data!,
    jobs = data.job,
    resumes = data.resume,
    events = data.event,
    inbox = data.inbox.filter((i) => !i.hidden);
  const sent = jobs.filter(
      (a) => wasSent(a) || (a.status === "Closed" && reached(a, "Applied")),
    ),
    agenda = jobs.flatMap(tasks).sort((a, b) => a.date.localeCompare(b.date)),
    due = agenda.filter((t) => t.date <= day()),
    quiet = silent(jobs, data.wait);
  const views = data.views || [],
    current = { q: q.trim(), stage, source, focus, sort },
    filtered = Object.values(current).some(Boolean),
    active = views.find((v) =>
      (Object.keys(current) as (keyof typeof current)[]).every(
        (k) => v[k] === current[k],
      ),
    );
  function use(v: Omit<View, "id" | "name">) {
    search(v.q);
    filter(v.stage);
    setSource(v.source);
    // An older filter may name a group that no longer exists.
    setFocus(v.focus in attention ? v.focus : "");
    order(v.sort in sorts ? v.sort : "");
    turn(0);
  }
  const setting = {
    goal: {
      title: "Weekly goal",
      label: "Applications per week",
      max: 10000,
      value: data.goal,
      button: "Save goal",
    },
    wait: {
      title: "Follow-up suggestions",
      label: "Days without a reply before suggesting a follow-up",
      max: 365,
      value: data.wait,
      button: "Save days",
    },
  }[modal];
  const start = day(-((new Date().getDay() + 6) % 7)),
    n = sent.filter((x) => x.applied >= start && x.applied <= day()).length,
    pct = Math.round((100 * n) / data.goal);
  const saved = toSubmit(jobs),
    needs = (Object.keys(attention) as Focus[])
      .map((key) => ({
        key,
        name: attention[key].name,
        total: jobs.filter(attention[key].has).length,
      }))
      .filter((x) => x.total);
  const some = (n: number, one: string) =>
    n ? [n + " " + one + (n === 1 ? "" : "s")] : [];
  const today = [
    ...some(due.filter((t) => t.k === "interview").length, "interview"),
    ...some(due.filter((t) => t.k === "follow").length, "follow-up"),
    ...some(due.filter((t) => t.k === "reply").length, "offer reply").map((x) =>
      x.replace("replys", "replies"),
    ),
    ...some(saved.length, "saved job"),
  ];
  const summary =
    (today.length
      ? "You have " +
        today.join(", ").replace(/, ([^,]*)$/, " and $1") +
        " to take care of. "
      : "Nothing is waiting for you today. ") +
    (n >= data.goal
      ? "You reached this week’s goal."
      : some(data.goal - n, "more application") + " to reach this week’s goal.");
  const date = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const found = sorted(
      jobs.filter(
        (a) =>
          (!stage || a.status === stage || ending(a) === stage) &&
          (!source || source === a.source) &&
          (!focus || attention[focus].has(a)) &&
          matches(a, q),
      ),
      sort,
    ),
    pages = Math.ceil(found.length / 10),
    index = Math.max(0, Math.min(pg, pages - 1)),
    // Jobs hidden by a filter are never changed by accident.
    chosen = found.filter((a) => picked.includes(a.id!));
  const count = (list: Job[]) =>
    list.length + (list.length === 1 ? " job" : " jobs");
  // Asks first, then changes every chosen job in one go.
  async function together(
    question: Parameters<typeof ask>[0],
    msg: string,
    fn: () => Promise<unknown>,
  ) {
    if (!(await ask(question))) return;
    run(
      async () => {
        await fn();
        pick([]);
      },
      msg,
      chosen,
    );
  }
  function show(a: Job = fresh()) {
    edit(a);
    setBefore(a);
    answer("");
    open("job");
  }
  const contacts = people(jobs, data.contacts || []);
  function meet(c: Contact = nobody) {
    const { id, name, company, email, phone, notes } = c,
      value = { id, name, company, email, phone, notes };
    setWho(value);
    setWhoBefore(value);
    open("contact");
  }
  // An older deliberate repeat stays quiet until its details change.
  const twin =
    modal === "job" &&
    (!j.id ||
      (["company", "role", "url"] as const).some((k) => j[k] !== before[k]))
      ? duplicate(j, jobs)
      : undefined;
  async function openTwin(a: Job) {
    if (
      !(await ask({
        title: "Open the job you already have?",
        detail: "What you typed in this form will be discarded.",
        yes: "Open job",
        no: "Keep editing",
      }))
    )
      return;
    const from = opener.current;
    show(a);
    opener.current = from;
    setTimeout(() => {
      dialog.current?.scrollTo(0, 0);
      dialog.current?.querySelector("input")?.focus();
    });
  }
  function navigate(i: number) {
    if (i !== page) location.hash = menu[i].toLowerCase();
    reset(i);
  }
  function reset(i: number) {
    if (i !== page) scrollTo(0, 0);
    go(i);
    turn(0);
    filter("");
    setSource("");
    setFocus("");
    search("");
    open("");
    slide("");
  }
  function save(a: Job) {
    return a.id
      ? change("jobs/" + a.id, "PUT", a, "Saved", [a])
      : change("jobs", "POST", a);
  }
  // Answering an offer here only updates this tracker.
  async function decide(a: Job, outcome: "Accepted" | "Declined") {
    const yes = outcome === "Accepted" ? "Accept" : "Decline";
    if (
      await ask({
        title: yes + " the offer from " + a.company + "?",
        detail:
          "This marks the job as " +
          outcome +
          " here. It does not tell the company, so remember to reply to them yourself.",
        yes,
      })
    )
      change("jobs/" + a.id, "PUT", moveTo(a, outcome), "Marked as " + outcome, [a]);
  }
  function saveAndAdd() {
    return run(async () => {
      await api("jobs", "POST", j);
      const next = fresh();
      edit(next);
      setBefore(next);
    }, j.company + " saved. Add the next one.");
  }
  function add(items: Job[]) {
    run(async () => {
      const r = await api("import", "POST", items);
      navigate(1);
      say(
        r.added +
          " added · " +
          r.updated +
          " updated · " +
          r.duplicates +
          " unchanged",
      );
    });
  }
  const empty = (
    <div className="empty">
      <BriefcaseBusiness />
      <h3>Start with your applications</h3>
      <p>Import your Excel tracker or add a job above.</p>
      <div className="tools">
        <B variant="outline" onClick={() => open("import")}>
          <Upload /> Import Excel
        </B>
        <B variant="outline" onClick={() => add(demo())}>
          Add 6 example jobs
        </B>
      </div>
    </div>
  );
  function table(list: Job[], all = false) {
    return !jobs.length ? (
      empty
    ) : !list.length ? (
      <p>No applications match these filters.</p>
    ) : (
      <div className="scroll">
        <table className="jobs">
          <thead>
            <tr>
              {[
                "Company & role",
                "Stage",
                "Next step",
                ...(all
                  ? ["Applied", "Priority", "Source", "Recruiter", "Salary / rate"]
                  : []),
              ].map((k, i) => {
                const by = all && ["company", "status", "", "applied"][i],
                  on = by && sort.replace("-", "") === by;
                // Dates start with the newest, the others from the top.
                const [first, second] =
                  by === "applied" ? ["-applied", "applied"] : [by, "-" + by];
                return (
                  <th
                    key={k}
                    className={i > 3 ? "extra" : ""}
                    aria-sort={
                      on
                        ? sort[0] === "-"
                          ? "descending"
                          : "ascending"
                        : undefined
                    }
                  >
                    {by ? (
                      <button
                        title={"Sort by " + k.toLowerCase()}
                        onClick={() => {
                          order((sort === first ? second : first) as string);
                          turn(0);
                        }}
                      >
                        {k}{" "}
                        {!on ? (
                          <ChevronsUpDown />
                        ) : sort[0] === "-" ? (
                          <ChevronDown />
                        ) : (
                          <ChevronUp />
                        )}
                      </button>
                    ) : (
                      k
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {list.map((a) => {
              let t = tasks(a)[0];
              return (
                <tr key={a.id} onClick={() => show(a)}>
                  <td className={all ? "pick" : ""}>
                    {all && (
                      <label onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={"Select " + a.company + " " + a.role}
                          checked={picked.includes(a.id!)}
                          onChange={() =>
                            pick(
                              picked.includes(a.id!)
                                ? picked.filter((id) => id !== a.id)
                                : [...picked, a.id!],
                            )
                          }
                        />
                      </label>
                    )}
                    <button className="identity" onClick={() => show(a)}>
                      {initials(a)}
                      <span>
                        {a.company}
                        <small>{a.role || "Role unspecified"}</small>
                      </span>
                    </button>
                  </td>
                  <td>
                    {badge(standing(a))}
                    <div className="reach">
                      {steps(a, events)}
                      {age(a) && <small className="age">{age(a)}</small>}
                    </div>
                    {closes(a) && (
                      <small className="age late">{closes(a)}</small>
                    )}
                  </td>
                  <td className={t || a.status === "Closed" ? "" : "none"}>
                    {t ? (
                      <>
                        {t.name}
                        <small>{fmt(t.date)}</small>
                      </>
                    ) : a.status === "Closed" ? (
                      "Archived"
                    ) : (
                      "–"
                    )}
                  </td>
                  {all && (
                    <>
                      <td>{fmt(a.applied) || "–"}</td>
                      {(["priority", "source", "recruiter", "salary"] as const).map(
                        (k) => (
                          <td key={k} className="extra">
                            {a[k] || "–"}
                          </td>
                        ),
                      )}
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  function schedule(list: typeof agenda) {
    return list.length ? (
      list.map(({ j: a, k, name, date, n }) => (
        <div className="task" key={a.id + k + n}>
          <button
            className="tick"
            aria-label={"Complete: " + name + " · " + a.company}
            title={n < 0 ? "Complete and clear this date" : "Mark this interview as done"}
            onClick={() =>
              save(
                k === "reply"
                  ? { ...a, terms: { ...a.terms, reply: "" } }
                  : n < 0
                  ? {
                      ...a,
                      [k]: "",
                      nudged: k === "follow" ? day() : a.nudged,
                    }
                  : {
                      ...a,
                      rounds: a.rounds!.map((r, i) =>
                        i === n ? { ...r, done: true } : r,
                      ),
                    },
              )
            }
          >
            <Check />
          </button>
          <button className="grow text-left" onClick={() => show(a)}>
            <b>
              {name} · {a.company}
            </b>
            <small className={date < day() ? "late" : ""}>
              {fmt(date)} · {a.role}
            </small>
          </button>
          {session!.google && session!.mail && k === "interview" && (
            <B
              variant="ghost"
              title="Add to Google Calendar"
              onClick={() =>
                change(
                  "calendar/" + a.id + "?on=" + date,
                  "POST",
                  undefined,
                  "Added to Google Calendar",
                )
              }
            >
              <CalendarPlus />
            </B>
          )}
        </div>
      ))
    ) : (
      <p>
        All caught up. Add an interview or follow-up date to a job to see it
        here.
      </p>
    );
  }
  function versus() {
    const { rows, none } = scores(
      sent,
      resumes.map((r) => ({ id: r.id, name: title(r) })),
      reached,
    );
    return (
      <section className="panel stack">
        <h2>By resume</h2>
        {!resumes.length ? (
          <p>
            Upload your resumes and choose one for each job to see which gets
            more interviews.
          </p>
        ) : (
          <>
            <div className="scroll">
              <table className="scores">
                <thead>
                  <tr>
                    {["Resume", "Applied", "Interviews", "Offers", "Rate"].map(
                      (k) => (
                        <th key={k}>{k}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {[...rows, ...(none.sent ? [none] : [])].map((r) => (
                    <tr key={r.id} className={r.few || !r.id ? "few" : ""}>
                      <th scope="row">
                        {r.name}
                        {r.id && r.few && <small>Too few to judge</small>}
                      </th>
                      <td>{r.sent}</td>
                      <td>{r.interviews}</td>
                      <td>{r.offers}</td>
                      <td>{r.sent ? r.rate + "%" : "–"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Rate is how many applications led to an interview or offer. A
              resume needs at least {enough} applications for a fair
              comparison.
            </p>
          </>
        )}
      </section>
    );
  }
  const meter = (name: string, got: number, all: number) => (
    <div key={name}>
      <div className="row">
        <span>{name}</span>
        <span className="figure">
          {got} of {all} · <b>{percent(got, all)}</b>
        </span>
      </div>
      <progress aria-label={name} max={all || 1} value={got} />
    </div>
  );
  // Each day shows its number, so the color only helps.
  function activity() {
    const weeks = habit(sent, 13),
      days = weeks.flat().filter((d) => d.date <= day()),
      active = days.filter((d) => d.total),
      total = active.reduce((n, d) => n + d.total, 0),
      best = active.reduce((a, d) => (d.total >= a.total ? d : a), days[0]);
    const named = (date: string, more: Intl.DateTimeFormatOptions) =>
      new Date(date + "T12:00").toLocaleDateString("en-US", more);
    const month = (w: number) => weeks[w][0].date.slice(0, 7);
    return (
      <section className="panel stack">
        <h2>Applications per day</h2>
        <p>
          {total
            ? `${total} in the last 13 weeks, on ${active.length} ${active.length === 1 ? "day" : "days"}. The busiest was ${named(best.date, { month: "long", day: "numeric" })} with ${best.total}.`
            : "Nothing in the last 13 weeks. Days with applications will show here."}
        </p>
        <table className="days">
          <thead>
            <tr>
              <th>
                <span className="sr-only">Day</span>
              </th>
              {weeks.map((week, w) => (
                <th key={week[0].date}>
                  <span className="sr-only">
                    Week of {named(week[0].date, { month: "long", day: "numeric" })}
                  </span>
                  {/* A month name needs the room of two weeks. */}
                  {w < 12 && (w ? month(w) !== month(w - 1) : month(0) === month(1)) && (
                    <span aria-hidden>{named(week[0].date, { month: "short" })}</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks[0].map((first, d) => (
              <tr key={first.date}>
                <th scope="row">{named(first.date, { weekday: "short" })}</th>
                {weeks.map((week) => {
                  const { date, total: n } = week[d];
                  if (date > day()) return <td key={date} className="ahead" />;
                  return (
                    <td
                      key={date}
                      className={n > 3 ? "many" : n > 1 ? "some" : n ? "few" : ""}
                      title={
                        named(date, { weekday: "short", month: "short", day: "numeric" }) +
                        ": " +
                        n
                      }
                    >
                      {n || <span className="sr-only">0</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    );
  }
  function insights() {
    const month = (back: number) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - back);
      const list = sent.filter((a) => a.applied.startsWith(iso(d).slice(0, 7)));
      return { all: list.length, got: list.filter((a) => replied(a, events)).length };
    };
    const now = month(0),
      last = month(1),
      days = waits(sent, events),
      closed = sent.filter((a) => a.status === "Closed");
    const by = (name: string, key: Key, blank: string) => {
      const groups = replies(sent, key, events);
      return (
        <section className="panel stack">
          <h2>{name}</h2>
          {!sent.length && <p>Nothing to show yet.</p>}
          {groups
            .slice(0, 8)
            .map((g) => meter(g.name || blank, g.got, g.all))}
          {groups.length > 8 && (
            <p>Showing the 8 most used of {groups.length}.</p>
          )}
        </section>
      );
    };
    return (
      <>
        <div className="pair">
          <section className="panel stack">
            <h2>This month and last month</h2>
            <table className="scores">
              <thead>
                <tr>
                  <th>
                    <span className="sr-only">Figure</span>
                  </th>
                  <th>Last month</th>
                  <th>So far this month</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">Applications</th>
                  <td>{last.all}</td>
                  <td>{now.all}</td>
                </tr>
                <tr>
                  <th scope="row">With a reply</th>
                  <td>{last.got}</td>
                  <td>{now.got}</td>
                </tr>
                <tr>
                  <th scope="row">Response rate</th>
                  <td>{percent(last.got, last.all)}</td>
                  <td>{percent(now.got, now.all)}</td>
                </tr>
              </tbody>
            </table>
            <p>Recent applications may still get a reply.</p>
          </section>
          <section className="panel stack">
            <h2>Time to first reply</h2>
            {days.length ? (
              <>
                <div className="big">
                  {middle(days)} {middle(days) === 1 ? "day" : "days"}
                </div>
                <p>
                  The usual wait, based on {days.length}{" "}
                  {days.length === 1 ? "application" : "applications"} with a
                  recorded reply. The fastest took {days[0]} and the slowest{" "}
                  {days[days.length - 1]}.
                </p>
              </>
            ) : (
              <p>
                Move a job from Applied to Screening or Interview when they
                reply, and the usual wait will show here.
              </p>
            )}
          </section>
          {by("Response rate by source", "source", "No source")}
          {by("Response rate by role", "role", "No role")}
        </div>
        <div className="pair">
        <section className="panel stack">
          <h2>Where applications end</h2>
          {closed.length ? (
            stages
              .slice(2, 6)
              .map((s) =>
                meter(
                  "After " + s,
                  closed.filter((a) => furthest(a, events) === s).length,
                  closed.length,
                ),
              )
          ) : (
            <p>Closed applications will show the last stage they reached.</p>
          )}
        </section>
        {!!closed.length && (
          <section className="panel stack">
            <h2>How applications ended</h2>
            {[...Object.keys(outcomes), ""].map((x) => {
              const total = closed.filter((a) => ending(a) === x).length;
              return total ? meter(x || "Not set", total, closed.length) : null;
            })}
          </section>
        )}
        </div>
        <p>
          A reply means a screening call, an interview or an offer. Small
          numbers can change quickly, so check how many applications a figure
          is based on.
        </p>
      </>
    );
  }
  const suggestions = (list: Job[]) => (
    <section className="panel stack">
      <div className="row">
        <h2>Suggested follow-ups</h2>
        <B
          variant="ghost"
          title="Change when follow-ups are suggested"
          onClick={() => open("wait")}
        >
          After {data.wait} {data.wait === 1 ? "day" : "days"}
        </B>
      </div>
      {list.length ? (
        <div>
          {list.map((a) => (
            <div className="task nudge" key={a.id}>
              <button className="grow text-left" onClick={() => show(a)}>
                <b>{a.company}</b>
                <small>
                  {a.role && a.role + " · "}Applied {age(a)}
                </small>
              </button>
              <B
                variant="outline"
                aria-label={"Follow up today: " + a.company}
                disabled={busy}
                onClick={() =>
                  change(
                    "jobs/" + a.id,
                    "PUT",
                    { ...a, follow: day() },
                    "Added to today’s priorities",
                    [a],
                  )
                }
              >
                Follow up today
              </B>
              <B
                variant="ghost"
                aria-label={"Not now: " + a.company}
                title={"Ask again in " + data.wait + " days"}
                disabled={busy}
                onClick={() =>
                  change(
                    "jobs/" + a.id,
                    "PUT",
                    { ...a, nudged: day() },
                    "Hidden for now",
                    [a],
                  )
                }
              >
                Not now
              </B>
            </div>
          ))}
        </div>
      ) : (
        <p>Applied jobs with no reply will be suggested here.</p>
      )}
      {list.length < quiet.length && (
        <B
          variant="ghost"
          className="self-start"
          onClick={() => navigate(3)}
        >
          See all {quiet.length} <ArrowRight />
        </B>
      )}
    </section>
  );
  const stats = [
    sent.length,
    jobs.filter((a) => a.status === "Applied").length,
    jobs.filter((a) => ["Screening", "Interview"].includes(a.status)).length,
    jobs.filter((a) => a.status === "Offer").length,
    percent(sent.filter((a) => replied(a, events)).length, sent.length),
  ];
  function reached(a: Job, stage: string) {
    const later = stages.slice(stages.indexOf(stage), stages.indexOf("Closed"));
    return (
      later.includes(a.status) ||
      hadOffer(a) ||
      events.some(
        (e) =>
          e.job === a.id &&
          later.some((st) => e.label.endsWith(" " + st)),
      )
    );
  }
  function comparison(group: Job[]) {
    let count = group.filter((a) => reached(a, "Interview")).length;
    return group.length
      ? count +
          " of " +
          group.length +
          " interviewed or offered · " +
          Math.round((100 * count) / group.length) +
          "%"
      : "No submissions";
  }
  const trend = Array.from(
    { length: period === "Daily" ? 14 : period === "Weekly" ? 8 : 6 },
    (_, i) => {
      let d = new Date(),
        start = "",
        end = "";
      if (period === "Monthly") {
        d.setDate(1);
        d.setMonth(d.getMonth() + i - 5);
        start =
          d.getFullYear() +
          "-" +
          String(d.getMonth() + 1).padStart(2, "0") +
          "-01";
        end = start.slice(0, 8) + "31";
      } else {
        let offset =
          period === "Daily" ? i - 13 : (i - 7) * 7 - ((d.getDay() + 6) % 7);
        start = day(offset);
        end = day(offset + (period === "Daily" ? 0 : 6));
      }
      return {
        date: fmt(start),
        Applications: sent.filter((a) => a.applied >= start && a.applied <= end)
          .length,
      };
    },
  );
  function field(k: Key) {
    const props = {
      value: j[k],
      onChange: (
        e: React.ChangeEvent<
          | HTMLInputElement
          | HTMLSelectElement
          | HTMLTextAreaElement
        >,
      ) => edit({ ...j, [k]: e.target.value }),
    };
    return (
      <label
        key={k}
        className={
          ["notes", "description"].includes(k)
            ? "col-span-full"
            : ""
        }
      >
        {k === "resume"
          ? "Resume"
          : k === "fit"
            ? "Fit score (0 to 100)"
            : labels[k]}
        {k === "outcome" ? (
          <select {...props} value={ending(j) || "Not set"}>
            <option>Not set</option>
            {Object.entries(outcomes).map(([value, words]) => (
              <option key={value} value={value}>
                {value}: {words}
              </option>
            ))}
          </select>
        ) : k === "status" ? (
          <select
            {...props}
            onChange={(e) => edit(moveTo(j, e.target.value))}
          >
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        ) : k === "resume" ? (
          <select
            value={j.resume || (j.resume_file ? "" : "none")}
            onChange={(e) => {
              const r = resumes.find((x) => x.id === e.target.value);
              edit({ ...j, resume: r?.id || "", resume_file: r?.name || "" });
            }}
          >
            {/* A name from a spreadsheet links itself once the file is uploaded. */}
            {!j.resume && j.resume_file && (
              <option value="">{j.resume_file} (not uploaded)</option>
            )}
            <option value="none">No resume linked</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {title(r)}
              </option>
            ))}
          </select>
        ) : k === "priority" ? (
          <select {...props}>
            <option value="">Not set</option>
            {/* Keep other words that came from a spreadsheet. */}
            {Array.from(
              new Set([...priorities, before[k]]),
            )
              .filter(Boolean)
              .map((s) => (
                <option key={s}>{s}</option>
              ))}
          </select>
        ) : ["description", "notes"].includes(k) ? (
          <textarea rows={3} {...props} />
        ) : (
          <input
            required={k === "company"}
            list={k === "recruiter" ? "people" : undefined}
            {...(k === "fit" && {
              inputMode: "numeric",
              placeholder: "How well you match, 100 is best",
              title: "A whole number from 0 to 100",
              // Older values such as 8/10 stay until changed.
              pattern:
                j.fit === before.fit
                  ? undefined
                  : "100|[0-9]{1,2}",
            })}
            type={
              dates.includes(k)
                ? "date"
                : k === "url"
                  ? "url"
                  : "text"
            }
            {...props}
          />
        )}
      </label>
    );
  }
  // Details found in the description, offered only for fields that are empty.
  function hints() {
    const found = Object.entries(describe(j.description)).filter(
      ([k]) => !j[k as Key].trim(),
    ) as [Key, string][];
    if (!found.length) return null;
    return (
      <div className="hints col-span-full" role="group" aria-label="Suggested details">
        <b>Found in the description</b>
        {found.map(([k, v]) => (
          <div key={k}>
            <span>
              <small>{labels[k]}</small>
              {v}
            </span>
            <B
              type="button"
              variant="outline"
              aria-label={"Use " + labels[k] + ": " + v}
              onClick={() => edit({ ...j, [k]: v })}
            >
              Use
            </B>
          </div>
        ))}
        {found.length > 1 && (
          <B
            type="button"
            onClick={() => edit({ ...j, ...Object.fromEntries(found) })}
          >
            Use all {found.length}
          </B>
        )}
      </div>
    );
  }
  function directory() {
    const text = find.trim().toLowerCase(),
      list = contacts.filter((c) =>
        [c.name, c.company, c.email, c.phone, c.notes, ...c.jobs.map((a) => a.company)].some(
          (v) => v.toLowerCase().includes(text),
        ),
      );
    return (
      <section className="panel stack">
        <p>
          Recruiters and other people in your job search. The Recruiter field of
          a job links it to a person here.
        </p>
        {(contacts.length > 5 || !!find) && (
          <input
            type="search"
            aria-label="Search contacts"
            placeholder="Search contacts…"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
        )}
        {!contacts.length && <p>No contacts yet.</p>}
        {!!contacts.length && !list.length && <p>No contacts match this search.</p>}
        <div>
          {list.map((c) => (
            <button className="need person" key={c.name} onClick={() => meet(c)}>
              <i className="avatar" aria-hidden>
                {letters(c.name)}
              </i>
              <span>
                <strong>{c.name}</strong>
                <small>
                  {[
                    c.company,
                    c.email,
                    c.phone,
                    c.jobs.length + (c.jobs.length === 1 ? " job" : " jobs"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </span>
              <ArrowRight />
            </button>
          ))}
        </div>
      </section>
    );
  }
  function card() {
    const linked =
      contacts.find((c) => whoBefore.name && person(c.name) === person(whoBefore.name))
        ?.jobs || [];
    const input = (
      k: "name" | "company" | "email" | "phone",
      name: string,
      more: React.ComponentProps<"input"> = {},
    ) => (
      <label>
        {name}
        <input
          value={who[k]}
          onChange={(e) => setWho({ ...who, [k]: e.target.value })}
          {...more}
        />
      </label>
    );
    return (
      <>
        <h2>{whoBefore.name ? "Edit contact" : "Add contact"}</h2>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const { id, ...value } = who;
            change(
              "contacts?was=" + encodeURIComponent(whoBefore.name),
              "PUT",
              value,
              "Contact saved",
            );
          }}
        >
          <fieldset className="fields" disabled={busy}>
            {input("name", "Name", { required: true, maxLength: 200 })}
            {input("company", "Company", { maxLength: 300 })}
            {input("email", "Email", { type: "email", maxLength: 254 })}
            {input("phone", "Phone", { type: "tel", maxLength: 60 })}
            <label className="col-span-full">
              Notes
              <textarea
                rows={3}
                maxLength={20000}
                value={who.notes}
                onChange={(e) => setWho({ ...who, notes: e.target.value })}
              />
            </label>
          </fieldset>
          {whoBefore.name && (
            <div>
              <h3>Linked jobs</h3>
              {linked.map((a) => (
                <button
                  type="button"
                  className="need"
                  key={a.id}
                  onClick={async () => (await close()) && show(a)}
                >
                  {initials(a)}
                  <span>
                    {a.company}
                    <small>{a.role || "Role unspecified"}</small>
                  </span>
                  {badge(standing(a))}
                </button>
              ))}
              {!linked.length && (
                <p>Enter this name as the Recruiter of a job to link it.</p>
              )}
            </div>
          )}
          <div className="row savebar">
            <B disabled={busy}>Save contact</B>
            {whoBefore.email && (
              <a href={"mailto:" + encodeURIComponent(whoBefore.email)}>Email</a>
            )}
            {whoBefore.phone && (
              <a href={"tel:" + whoBefore.phone.replace(/[^\d+]/g, "")}>Call</a>
            )}
            {whoBefore.id && (
              <B
                type="button"
                variant="danger"
                onClick={async () =>
                  (await ask({
                    title: "Delete " + whoBefore.name + "?",
                    detail: linked.length
                      ? "This deletes the email, phone and notes. The name stays on the linked jobs, so it also stays in this list."
                      : "This cannot be undone.",
                    yes: "Delete",
                    danger: true,
                  })) &&
                  change("contacts/" + whoBefore.id, "DELETE", undefined, "Contact deleted")
                }
              >
                <Trash2 /> Delete
              </B>
            )}
          </div>
        </form>
      </>
    );
  }
  function rounds() {
    const all = j.rounds || [];
    const change = (n: number, more: Partial<Round>) =>
      edit({ ...j, rounds: all.map((r, i) => (i === n ? { ...r, ...more } : r)) });
    return (
      <fieldset key="Interviews" className="stack">
        <legend>Interview rounds</legend>
        {all.map((r, n) => (
          <details className="round" key={n} open={n >= (before.rounds || []).length}>
            <summary>
              {r.type || "Interview " + (n + 1)}
              <small>
                {[r.date && fmt(r.date), r.done && "Done"].filter(Boolean).join(" · ")}
              </small>
            </summary>
            <div className="fields" role="group" aria-label={"Interview " + (n + 1)}>
              <label>
                Round date
                <input
                  type="date"
                  value={r.date}
                  onChange={(e) => change(n, { date: e.target.value })}
                />
              </label>
              <label>
                Type
                <input
                  list="rounds"
                  value={r.type}
                  placeholder="Phone call, technical, final…"
                  onChange={(e) => change(n, { type: e.target.value })}
                />
              </label>
              <label className="col-span-full">
                People
                <input
                  value={r.people}
                  placeholder="Who you will meet"
                  onChange={(e) => change(n, { people: e.target.value })}
                />
              </label>
              {(
                [
                  ["questions", "Questions"],
                  ["notes", "Preparation"],
                  ["feedback", "Feedback"],
                ] as const
              ).map(([k, name]) => (
                <label className="col-span-full" key={k}>
                  {name}
                  <textarea
                    rows={3}
                    value={r[k]}
                    placeholder={
                      {
                        questions: "Questions to ask, or that you expect",
                        notes: "What to read, practice or bring",
                        feedback: "How it went and what they said",
                      }[k]
                    }
                    onChange={(e) => change(n, { [k]: e.target.value })}
                  />
                </label>
              ))}
              <label className="check">
                <input
                  type="checkbox"
                  checked={r.done}
                  onChange={(e) => change(n, { done: e.target.checked })}
                />
                Done
              </label>
              <B
                type="button"
                variant="ghost"
                className="justify-self-end"
                onClick={() => edit({ ...j, rounds: all.filter((_, i) => i !== n) })}
              >
                <Trash2 /> Remove round
              </B>
            </div>
          </details>
        ))}
        <datalist id="rounds">
          {["Phone call", "Technical", "System design", "Behavioral", "Onsite", "Final"].map(
            (x) => (
              <option key={x} value={x} />
            ),
          )}
        </datalist>
        {all.length < 20 && (
          <B
            type="button"
            variant="outline"
            className="self-start"
            onClick={() =>
              edit({
                ...j,
                rounds: [
                  ...all,
                  {
                    date: "",
                    type: "",
                    people: "",
                    questions: "",
                    notes: "",
                    feedback: "",
                    done: false,
                  },
                ],
              })
            }
          >
            <Plus /> Add interview round
          </B>
        )}
      </fieldset>
    );
  }
  function terms() {
    const t = j.terms || {};
    const input = (
      k: Exclude<keyof Terms, "place" | "growth">,
      name: string,
      more: React.ComponentProps<"input"> = {},
    ) => (
      <label key={k}>
        {name}
        <input
          maxLength={200}
          value={t[k] || ""}
          onChange={(e) => edit({ ...j, terms: { ...t, [k]: e.target.value } })}
          {...more}
        />
      </label>
    );
    return (
      <details
        key="Offer"
        className="more"
        open={j.status === "Offer" || !!Object.keys(before.terms || {}).length}
      >
        <summary>Offer details</summary>
        <div className="fields">
          {input("pay", "Offered pay", { placeholder: "$120,000 a year, or $60 an hour" })}
          {input("bonus", "Yearly bonus", { placeholder: "$5,000 or 10%" })}
          {input("signing", "One-time bonus", { placeholder: "$20,000 signing bonus" })}
          {input("stock", "Stock for a year", { placeholder: "$40,000 over 4 years" })}
          {input("off", "Paid time off", { placeholder: "15 days" })}
          {input("office", "Office days a week", {
            type: "number",
            min: 0,
            max: 7,
            step: 1,
            placeholder: "0 when fully remote",
          })}
          {input("reply", "Reply by", { type: "date" })}
          <label className="col-span-full">
            Benefits
            <textarea
              rows={2}
              maxLength={2000}
              value={t.benefits || ""}
              placeholder="Health insurance, 401(k) match…"
              onChange={(e) =>
                edit({ ...j, terms: { ...t, benefits: e.target.value } })
              }
            />
          </label>
        </div>
      </details>
    );
  }
  function group([name, list]: [string, Key[]]) {
    return (
      <fieldset className="fields" key={name}>
        <legend>{name}</legend>
        {list
          .filter((k) => k !== "reason" || j.status === "Closed" || j.reason)
          .filter((k) => k !== "outcome" || j.status === "Closed")
          .map(field)}
        {list.includes("description") && hints()}
      </fieldset>
    );
  }
  return (
    <div className={"shell" + (mini ? " mini" : "")}>
      <header inert={!!modal}>
        <button
          className="burger"
          aria-label="Open menu"
          aria-expanded={panel === "menu"}
          onClick={() => slide("menu")}
        >
          <Menu />
        </button>
        <button
          className="fold"
          aria-label="Fold side menu"
          aria-pressed={mini}
          onClick={() => collapse(!mini)}
        >
          <PanelLeft />
        </button>
        <strong>
          <Logo />
          <span>Shortlist</span>
        </strong>
        {panel && (
          <div className={"scrim " + panel} onClick={() => slide("")} />
        )}
        <nav aria-label="Pages" className={panel === "menu" ? "open" : ""}>
          <div className="navtop">
            <strong>
              <Logo />
              <span>Shortlist</span>
            </strong>
            <button aria-label="Close menu" onClick={() => slide("")}>
              <X />
            </button>
          </div>
          {places.map((i) => {
            const m = menu[i];
            let Icon = icons[i];
            // Without Gmail there is nothing to show. Settings can connect it.
            if (m === "Inbox" && !(session.google && session.mail)) return null;
            return (
              <button
                key={m}
                title={m}
                className={page === i ? "selected" : ""}
                aria-current={page === i ? "page" : undefined}
                onClick={() => navigate(i)}
              >
                <Icon />
                <span>{m}</span>
                {((i === 3 && due.length > 0) ||
                  (i === 6 && inbox.length > 0)) && (
                  <em title={i === 3 ? "Due today or overdue" : "New"}>
                    {i === 3 ? due.length + " due" : inbox.length + " new"}
                  </em>
                )}
              </button>
            );
          })}
        </nav>
        <div className="grow" />
        <button
          className="theme"
          aria-label="Toggle theme"
          onClick={() => {
            localStorage.theme = dark ? "light" : "dark";
            theme(!dark);
          }}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <div className="account">
          <button
            className="avatar"
            aria-label="Your account"
            aria-expanded={panel === "account"}
            onClick={() => slide(panel === "account" ? "" : "account")}
          >
            {letters(session.name || session.email)}
          </button>
          {panel === "account" && (
            <div className="accountmenu">
              <div>
                <b>{session.name || "Your account"}</b>
                <small>{session.email}</small>
              </div>
              <button onClick={() => navigate(7)}>
                <Settings2 /> Profile & settings
              </button>
              {session.admin && (
                <button
                  onClick={() => {
                    navigate(7);
                    setTimeout(() =>
                      document.getElementById("invites")?.scrollIntoView(),
                    );
                  }}
                >
                  <UserPlus /> Invite people
                </button>
              )}
              <button
                onClick={() =>
                  run(async () => {
                    await api("logout", "POST");
                    qc.clear();
                    location.reload();
                  })
                }
              >
                <LogOut /> Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      <main inert={!!modal || panel === "menu"}>
        <div className="content stack">
          <div className="row title">
            <div>
              <h1>{page ? menu[page] : date}</h1>
              {!page && !!jobs.length && <p>{summary}</p>}
            </div>
            {menu[page] === "Contacts" && (
              <div className="tools actions">
                <B className="add" onClick={() => meet()}>
                  <Plus /> Add contact
                </B>
              </div>
            )}
            {!["Resumes", "Contacts"].includes(menu[page]) && (
              <div className={"tools actions" + (page ? "" : " wide")}>
                {["Applications", "Settings"].includes(menu[page]) && (
                  <>
                    <B variant="outline" onClick={() => open("import")}>
                      <Upload /> Import Excel
                    </B>
                    <B variant="outline" onClick={() => download(jobs, contacts)}>
                      <Download /> Export
                    </B>
                  </>
                )}
                {menu[page] !== "Settings" && (
                  <B className="add" onClick={() => show()}>
                    <Plus /> Add application
                  </B>
                )}
              </div>
            )}
          </div>
          {page === 0 && (
            <>
              <div className={needs.length ? "overview" : ""}>
                <section className="panel mint stack">
                  <div className="row">
                    <h2>Today’s plan</h2>
                  </div>
                  <div>
                    {(!!due.length || !saved.length) &&
                      schedule(due.slice(0, 4))}
                    {saved.slice(0, 3).map((a) => (
                      <div className="task" key={a.id}>
                        <button
                          className="tick"
                          aria-label={"Mark as applied: " + a.company}
                          title="Mark as applied today"
                          onClick={() => save(moveTo(a, "Applied"))}
                        >
                          <Check />
                        </button>
                        <button
                          className="grow text-left"
                          onClick={() => show(a)}
                        >
                          <b>Submit application · {a.company}</b>
                          <small>
                            {[
                              a.role,
                              closes(a),
                              a.priority && a.priority + " priority",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </button>
                      </div>
                    ))}
                  </div>
                  <B
                    variant="ghost"
                    className="self-start"
                    onClick={() => navigate(3)}
                  >
                    See schedule <ArrowRight />
                  </B>
                </section>
                {!!needs.length && (
                  <section className="panel stack">
                    <h2>Needs your attention</h2>
                    <div>
                      {needs.map((x) => (
                        <button
                          className="need"
                          key={x.key}
                          onClick={() => {
                            if (x.key === "offers") {
                              setLineup(null);
                              return navigate(9);
                            }
                            navigate(1);
                            setFocus(x.key);
                          }}
                        >
                          <b>{x.total}</b> <span>{x.name}</span> <ArrowRight />
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>
              <div className="panel stats">
                {[
                  "Total applications",
                  "Awaiting reply",
                  "Interviewing",
                  "Offers",
                  "Response rate",
                ].map((s, i) => (
                  <article key={s}>
                    <div>
                      <small>{s}</small>
                      <b>{stats[i]}</b>
                    </div>
                  </article>
                ))}
              </div>
              <div className="overview">
                <section className="panel stack">
                  <div className="row">
                    <h2>Recent applications</h2>
                    <B
                      variant="ghost"
                      onClick={() => {
                        navigate(1);
                        setTimeout(() =>
                          document.getElementById("search")?.focus(),
                        );
                      }}
                    >
                      <Search /> Search
                    </B>
                  </div>
                  {table(jobs.slice(0, 6))}
                  {!!jobs.length && (
                    <B
                      className="self-start"
                      variant="ghost"
                      onClick={() => navigate(1)}
                    >
                      View all applications <ArrowRight />
                    </B>
                  )}
                </section>
                <div className="stack">
                  {!!quiet.length && suggestions(quiet.slice(0, 3))}
                  <section className="panel stack">
                    <div className="row">
                      <h2>Weekly goal</h2>
                      <B variant="ghost" onClick={() => open("goal")}>
                        Edit
                      </B>
                    </div>
                    <div>
                      <div className="row">
                        <span>
                          <b className="big">{n}</b> of {data.goal} applications
                        </span>
                        <small>
                          {n >= data.goal
                            ? "Goal reached"
                            : data.goal - n + " more to go"}
                        </small>
                      </div>
                      <progress
                        className="goal"
                        aria-label="Weekly goal"
                        max={data.goal}
                        value={Math.min(n, data.goal)}
                      />
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}
          {page === 1 && (
            <section className="panel stack">
              <div className="tools filters">
                <input
                  id="search"
                  aria-label="Search applications"
                  placeholder="Search jobs, contacts, notes…"
                  value={q}
                  onChange={(e) => {
                    search(e.target.value);
                    turn(0);
                  }}
                />
                {[
                  [
                    stage,
                    filter,
                    [
                      ...stages,
                      ...Object.keys(outcomes).filter(
                        (x) => x === stage || jobs.some((a) => ending(a) === x),
                      ),
                    ],
                    "All stages",
                  ],
                  [
                    source,
                    setSource,
                    Array.from(
                      new Set(jobs.map((a) => a.source).filter(Boolean)),
                    ),
                    "All sources",
                  ],
                ].map(([value, set, options, label]: any) => (
                  <select
                    key={label}
                    aria-label={
                      label === "All stages"
                        ? "Filter by stage"
                        : "Filter by source"
                    }
                    value={value}
                    onChange={(e) => {
                      set(e.target.value);
                      turn(0);
                    }}
                  >
                    <option value="">{label}</option>
                    {options.map((s: string) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                ))}
                {/* Phones have no column headings to press. */}
                <select
                  className="sortby"
                  aria-label="Sort applications"
                  value={sort}
                  onChange={(e) => {
                    order(e.target.value);
                    turn(0);
                  }}
                >
                  {Object.entries(sorts).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {(!!views.length || filtered) && (
                <div className="tools views">
                  {views.map((v) => (
                    <span
                      className={"chip" + (v === active ? " on" : "")}
                      key={v.name}
                    >
                      <button
                        aria-pressed={v === active}
                        onClick={() =>
                          use(
                            v === active
                              ? { q: "", stage: "", source: "", focus: "", sort: "" }
                              : v,
                          )
                        }
                      >
                        {v.name}
                      </button>
                      <button
                        aria-label={"Delete saved filter " + v.name}
                        title="Delete this saved filter"
                        disabled={busy}
                        onClick={() =>
                          change(
                            "views/" + v.id,
                            "DELETE",
                            undefined,
                            v.name + " deleted",
                          )
                        }
                      >
                        <X />
                      </button>
                    </span>
                  ))}
                  {filtered && !active && (
                    <B variant="ghost" onClick={() => open("view")}>
                      <Plus /> Save these filters
                    </B>
                  )}
                </div>
              )}
              {focus && (
                <button
                  className="chip"
                  title="Remove this filter"
                  onClick={() => {
                    setFocus("");
                    turn(0);
                  }}
                >
                  {attention[focus].name} <X />
                </button>
              )}
              {!!found.length && (
                <div className={"bulk" + (chosen.length ? " on" : "")}>
                  <label className="all">
                    <input
                      type="checkbox"
                      checked={chosen.length === found.length}
                      ref={(box) => {
                        if (box)
                          box.indeterminate =
                            !!chosen.length && chosen.length < found.length;
                      }}
                      onChange={() =>
                        pick(
                          chosen.length === found.length
                            ? []
                            : found.map((a) => a.id!),
                        )
                      }
                    />
                    Select all {count(found)}
                  </label>
                  {!!chosen.length && (
                    <div className="picks" role="group" aria-label="Selected jobs">
                      <b role="status">{chosen.length} selected</b>
                      <select
                        aria-label="Move selected jobs to"
                        value=""
                        disabled={busy}
                        onChange={(e) => {
                          const to = e.target.value;
                          together(
                            {
                              title: "Move " + count(chosen) + " to " + to + "?",
                              detail: "You can undo this for 10 seconds.",
                              yes: "Move",
                            },
                            count(chosen) + " moved to " + to,
                            () =>
                              api(
                                "jobs",
                                "PUT",
                                chosen
                                  .filter((a) => standing(a) !== to)
                                  .map((a) => moveTo(a, to)),
                              ),
                          );
                        }}
                      >
                        <option value="">Move to…</option>
                        {[...stages, ...Object.keys(outcomes)].map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      {chosen.length > 1 && (
                        <B
                          variant="outline"
                          onClick={() => {
                            setLineup(chosen.map((a) => a.id!));
                            pick([]);
                            navigate(9);
                          }}
                        >
                          <Scale /> Compare
                        </B>
                      )}
                      <B variant="outline" onClick={() => download(chosen)}>
                        <Download /> Export
                      </B>
                      <B
                        variant="danger"
                        disabled={busy}
                        onClick={() =>
                          together(
                            {
                              title: "Delete " + count(chosen) + "?",
                              detail:
                                "This also deletes their history. You can undo it for 10 seconds.",
                              yes: "Delete",
                              danger: true,
                            },
                            count(chosen) + " deleted",
                            () =>
                              api(
                                "jobs/delete",
                                "POST",
                                chosen.map((a) => a.id),
                              ),
                          )
                        }
                      >
                        <Trash2 /> Delete
                      </B>
                      <B variant="ghost" onClick={() => pick([])}>
                        Clear
                      </B>
                    </div>
                  )}
                </div>
              )}
              {table(found.slice(index * 10, index * 10 + 10), true)}
              <div className="row">
                <p role="status">{count(found)}</p>
                {pages > 1 && <div className="tools">
                  <B
                    variant="outline"
                    aria-label="Previous page"
                    disabled={!index}
                    onClick={() => turn(index - 1)}
                  >
                    <ChevronLeft />
                  </B>
                  Page {index + 1} of {pages}
                  <B
                    variant="outline"
                    aria-label="Next page"
                    disabled={index + 1 >= pages}
                    onClick={() => turn(index + 1)}
                  >
                    <ChevronRight />
                  </B>
                </div>}
              </div>
            </section>
          )}
          {page === 2 && (
            <div className="board">
              {stages.map((s) => (
                <div
                  className="lane stack"
                  key={s}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    let a = jobs.find(
                      (x) => x.id === e.dataTransfer.getData("text/plain"),
                    );
                    if (a && a.status !== s) save(moveTo(a, s));
                  }}
                >
                  <div className="row">
                    {badge(s)}
                    {jobs.filter((a) => a.status === s).length}
                  </div>
                  {jobs
                    .filter((a) => a.status === s)
                    .map((a) => (
                      <div className="card" key={a.id}>
                        <button
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData("text/plain", a.id!)
                          }
                          className="panel stack text-left"
                          onClick={() => show(a)}
                        >
                          {initials(a)}
                          <b>{a.company}</b>
                          {ending(a) && badge(ending(a))}
                          <small>
                            {[a.role, age(a), closes(a)].filter(Boolean).join(" · ")}
                          </small>
                          {steps(a, events)}
                        </button>
                        {/* Dragging does not work on touch screens. */}
                        <select
                          aria-label={"Move " + a.company + " to"}
                          value={a.status}
                          disabled={busy}
                          onChange={(e) =>
                            save(moveTo(a, e.target.value as Job["status"]))
                          }
                        >
                          {stages.map((x) => (
                            <option key={x} value={x}>
                              {x === s ? "Move to…" : x}
                            </option>
                          ))}
                          {Object.keys(outcomes)
                            .filter((x) => x !== ending(a))
                            .map((x) => (
                              <option key={x}>{x}</option>
                            ))}
                        </select>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          )}
          {page === 3 && (
            <>
              <section className="panel stack">
                <h2>Interviews & follow-ups</h2>
                <p>
                  {agenda.length > 0 &&
                    agenda.length +
                      (agenda.length === 1 ? " task, " : " tasks, ") +
                      due.length +
                      " due today or overdue. "}
                  Check a task to clear its date. Overdue tasks appear first.
                </p>
                {schedule(agenda)}
              </section>
              {suggestions(quiet)}
            </>
          )}
          {page === 4 && (
            <>
              <section className="panel stack">
                <div className="row">
                  <h2>Applications over time</h2>
                  <select
                    className="w-auto!"
                    aria-label="Time period"
                    value={period}
                    onChange={(e) => range(e.target.value)}
                  >
                    {["Daily", "Weekly", "Monthly"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <ResponsiveContainer height={265} width="100%">
                  <AreaChart data={trend}>
                    <CartesianGrid
                      vertical={false}
                      stroke="var(--border)"
                    />
                    <XAxis
                      dataKey="date"
                      fontSize={12}
                      stroke="var(--border)"
                      tickLine={false}
                      tick={{ fill: "var(--muted)" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      width={30}
                      fontSize={12}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "var(--muted)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--card)",
                        borderColor: "var(--border)",
                        borderRadius: 10,
                      }}
                      itemStyle={{ color: "var(--ink)" }}
                    />
                    <Area
                      dataKey="Applications"
                      stroke="var(--green)"
                      fill="var(--green)"
                      fillOpacity={0.1}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </section>
                <section className="panel stack">
                  <h2>Application funnel</h2>
                  <ol className="funnel">
                    {stages.slice(2, 6).map((s, i) => {
                      const count = i
                        ? sent.filter((a) => reached(a, s)).length
                        : sent.length;
                      return (
                        <li key={s}>
                          <div className="column" aria-hidden>
                            <i
                              style={{
                                height: (100 * count) / (sent.length || 1) + "%",
                              }}
                            />
                          </div>
                          <b>{count}</b>
                          <span>{s}</span>
                          <small>
                            {i
                              ? percent(count, sent.length) + " of applications"
                              : "All applications"}
                          </small>
                        </li>
                      );
                    })}
                  </ol>
                  <p>
                    Includes later stages and recorded history. Closed jobs
                    imported without a Furthest Stage count as applications only.
                  </p>
                </section>
              {activity()}
              {insights()}
              {versus()}
            </>
          )}
          {page === 5 && (
            <section className="panel stack">
              <h2>Resume library</h2>
              <p>
                Upload PDF, DOCX or TXT up to 5 MB. Uploading the same name
                creates a new version. Jobs with a matching Resume file link
                themselves, or select a version when editing a job.
              </p>
              <input
                type="file"
                accept=".pdf,.docx,.txt"
                multiple
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  if (!files.length) return;
                  run(async () => {
                    for (const f of files) {
                      const fd = new FormData();
                      fd.append("file", f);
                      await api("resumes", "POST", fd);
                    }
                  }, "Saved");
                  e.target.value = "";
                }}
              />
              {resumes.map((r) => (
                <div className="row task file" key={r.id}>
                  <div>
                    <a href={"/api/resumes/" + r.id}>
                      {title(r)} <Download />
                    </a>
                    <small>
                      {comparison(sent.filter((a) => a.resume === r.id))}
                    </small>
                  </div>
                  <B
                    variant="danger"
                    aria-label={"Delete " + title(r)}
                    onClick={async () =>
                      (await ask({
                        title: "Delete this resume?",
                        detail: title(r) + " will be deleted. This cannot be undone.",
                        yes: "Delete",
                        danger: true,
                      })) && change("resumes/" + r.id, "DELETE")
                    }
                  >
                    <Trash2 />
                  </B>
                </div>
              ))}
            </section>
          )}
          {page === 6 && (
            <section className="panel stack">
              <h2>Recruiter inbox</h2>
              {!session.mail || (!session.google && !session.configured) ? (
                <p>Gmail suggestions are not available on this site.</p>
              ) : !session.google ? (
                <B onClick={() => navigate(7)}>Set up Google access</B>
              ) : (
                <>
                  <p>
                    Suggestions from recent Gmail messages. Review the subject
                    and select an application to update its stage.
                  </p>
                  <B onClick={() => change("sync")}>Check Gmail</B>
                  {!inbox.length && <p>No new suggestions.</p>}
                  {inbox.map((m) => (
                    <div key={m.id} className="stack panel">
                      <b>{m.subject}</b>
                      <small>{m.sender}</small>
                      {badge(m.stage === "Closed" ? "Rejected" : m.stage)}
                      <select
                        aria-label={"Review with an application: " + m.subject}
                        defaultValue=""
                        onChange={(e) => {
                          let a = jobs.find((x) => x.id === e.target.value);
                          if (a) show({ ...a, ...heard(m.stage) });
                          e.target.value = "";
                        }}
                      >
                        <option value="">Review with an application</option>
                        {jobs.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.company} · {a.role}
                          </option>
                        ))}
                      </select>
                      <div className="tools">
                        <B
                          variant="outline"
                          onClick={() =>
                            show({
                              ...fresh(),
                              ...heard(m.stage),
                              notes: m.subject,
                              recruiter: m.sender,
                            })
                          }
                        >
                          New job
                        </B>
                        <B
                          variant="ghost"
                          onClick={() => change("inbox/" + m.id, "DELETE")}
                        >
                          Dismiss
                        </B>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </section>
          )}
          {page === 8 && directory()}
          {page === 9 && (
            <Comparison
              jobs={jobs}
              picked={lineup}
              pick={setLineup}
              resumes={resumes}
              busy={busy}
              fmt={fmt}
              badge={badge}
              head={(a) => (
                <button className="identity" onClick={() => show(a)}>
                  {initials(a)}
                  <span>
                    {a.company}
                    <small>{a.role || "Role unspecified"}</small>
                  </span>
                </button>
              )}
              open={show}
              save={save}
              end={decide}
            />
          )}
          {page === 7 && (
            <section className="panel stack">
              <h2>Your profile</h2>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  change(
                    "profile",
                    "PUT",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <label>
                  Your name
                  <input
                    name="name"
                    required
                    maxLength={80}
                    defaultValue={session.name}
                  />
                </label>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    required
                    maxLength={254}
                    defaultValue={session.email}
                  />
                </label>
                {session.password && (
                  <label>
                    Current password (only needed to change your email)
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                    />
                  </label>
                )}
                <B disabled={busy}>Save profile</B>
              </form>
              <h2>Sign-in</h2>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  change(
                    "password",
                    "PUT",
                    Object.fromEntries(new FormData(form)),
                    "Password saved. Other devices are signed out.",
                  );
                  form.reset();
                }}
              >
                {session.password && (
                  <label>
                    Current password
                    <input
                      name="current"
                      type="password"
                      required
                      autoComplete="current-password"
                    />
                  </label>
                )}
                <label>
                  New password
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={10}
                    placeholder="At least 10 characters"
                    autoComplete="new-password"
                  />
                </label>
                <B variant="outline" disabled={busy}>
                  {session.password ? "Change password" : "Set a password"}
                </B>
              </form>
              {session.configured &&
                (session.google_login ? (
                  <B
                    variant="outline"
                    onClick={() => change("google/connect", "DELETE")}
                  >
                    Remove Google sign-in
                  </B>
                ) : (
                  <GoogleButton href="/api/google/connect">
                    Connect Google sign-in
                  </GoogleButton>
                ))}
              <h2>Save jobs from other websites</h2>
              <p>
                Drag this button to your bookmarks bar. On a job page, press it
                to open Add application with the title and link filled in. You
                check it and save it yourself.
              </p>
              <a
                className="bookmark"
                // React refuses this kind of link, so it is set directly.
                ref={(a) =>
                  a?.setAttribute(
                    "href",
                    `javascript:(()=>{open('${location.origin}/#save='+encodeURIComponent(document.title.slice(0,300))+'&url='+encodeURIComponent(location.href),'_blank','noopener')})()`,
                  )
                }
                onClick={(e) => {
                  e.preventDefault();
                  say("Drag this button to your bookmarks bar, then press it on a job page.");
                }}
              >
                <Bookmark /> Save to Shortlist
              </a>
              <p>
                To show the bookmarks bar, press Ctrl+Shift+B, or ⌘+Shift+B on a
                Mac. This works best on a laptop.
              </p>
              {session.admin && (
                <>
                  <h2 id="invites">Invite people</h2>
                  <p>
                    Make a private link for each person. It lets one person in
                    and stops working after 7 days. Only you can see this.
                  </p>
                  {invite && (
                    <div>
                      <label htmlFor="invite">Send this link to one person</label>
                      <div className="copyable">
                        <input
                          id="invite"
                          readOnly
                          value={invite}
                          onFocus={(e) => e.target.select()}
                        />
                        <button
                          type="button"
                          aria-label="Copy link"
                          title="Copy link"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(invite);
                              copied(true);
                              setTimeout(() => copied(false), 2000);
                            } catch {
                              say("Could not copy. Select the link and copy it.");
                            }
                          }}
                        >
                          {copy ? <Check /> : <Copy />}
                        </button>
                      </div>
                    </div>
                  )}
                  <B
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const { code } = await api("invites", "POST");
                        const url = location.origin + "/#invite=" + code;
                        setInvite(url);
                        // The browser may refuse; the link is also shown.
                        await navigator.clipboard.writeText(url).catch(() => {});
                      }, "Private link ready")
                    }
                  >
                    {invite ? "Create another link" : "Create invite link"}
                  </B>
                  <B
                    variant="ghost"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !(await ask({
                          title: "Cancel unused links?",
                          detail:
                            "Every invite link that has not been used will stop working.",
                          yes: "Cancel links",
                          no: "Keep links",
                          danger: true,
                        }))
                      )
                        return;
                      setInvite("");
                      change("invites", "DELETE", undefined, "Links cancelled");
                    }}
                  >
                    Cancel unused links
                  </B>
                </>
              )}
              <h2>Integrations</h2>
              {(session.mail || session.google) && <h3>Gmail and Calendar</h3>}
              {session.mail ? (
                <p>
                  Optional and separate from Google sign-in. Get stage
                  suggestions from Gmail every 30 minutes and add all-day
                  Calendar events you choose.{" "}
                  <a href="/privacy#google">What we read and store</a>
                </p>
              ) : session.google ? (
                <p>
                  This site no longer offers this, and your Gmail is not being
                  checked. Disconnect to remove the saved access.
                </p>
              ) : null}
              {session.google ? (
                <B
                  variant="outline"
                  onClick={async () =>
                    (await ask({
                      title: "Disconnect Gmail and Calendar?",
                      detail: "The suggestions in your inbox will be cleared.",
                      yes: "Disconnect",
                      danger: true,
                    })) && change("google", "DELETE")
                  }
                >
                  Disconnect Gmail and Calendar
                </B>
              ) : !session.mail ? null : session.configured ? (
                <a href="/api/google/link">
                  Connect Gmail and Calendar <ArrowUpRight />
                </a>
              ) : (
                <p>Not available on this site yet.</p>
              )}
              <h3>AI assistant</h3>
              <p>
                {session.ai
                  ? "Enabled. Open a saved application for AI tools."
                  : "Not available on this site yet. Everything else works without it."}
              </p>
              <h3>Personal workspace</h3>
              <p>
                Your data is visible only to your account. Excel exports contain
                job fields only.
              </p>
              <p>
                <a href="/privacy">Privacy Policy</a> ·{" "}
                <a href="/terms">Terms</a>
              </p>
              <h3>For developers</h3>
              <small>
                <a href="/api/docs" target="_blank">
                  API documentation <ArrowUpRight />
                </a>
              </small>
              <h2>Delete account</h2>
              <p>
                Permanently deletes your account, jobs, resumes and history. This
                cannot be undone, so export your jobs first.
              </p>
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const form = Object.fromEntries(
                    new FormData(e.currentTarget),
                  );
                  if (
                    await ask({
                      title: "Delete your account?",
                      detail:
                        "Your account, jobs, resumes and history will be deleted for good. This cannot be undone.",
                      yes: "Delete account",
                      danger: true,
                    })
                  )
                    run(async () => {
                      await api("account/delete", "POST", form);
                      qc.clear();
                      location.reload();
                    });
                }}
              >
                <label>
                  Type your email to confirm
                  <input name="email" type="email" required autoComplete="off" />
                </label>
                {session.password && (
                  <label>
                    Your password
                    <input
                      name="password"
                      type="password"
                      required
                      autoComplete="current-password"
                    />
                  </label>
                )}
                <B variant="outline" disabled={busy}>
                  <Trash2 /> Delete my account
                </B>
              </form>
            </section>
          )}
        </div>
      </main>
      {popup}
      {modal && (
        <div className="overlay">
          <div
            ref={dialog}
            role="dialog"
            aria-modal
            aria-label={
              modal === "job"
                ? j.id
                  ? "Edit application"
                  : "Add application"
                : modal === "contact"
                  ? whoBefore.name || "Add contact"
                  : modal === "view"
                  ? "Save filters"
                  : setting?.title || "Import applications"
            }
            tabIndex={-1}
            className="panel stack modal"
          >
            <button
              className="close"
              aria-label="Close"
              onClick={close}
            >
              <X />
            </button>
            {modal === "import" && <Importer submit={add} />}
            {modal === "contact" && card()}
            {modal === "view" && (
              <form
                className="stack"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const value = new FormData(e.currentTarget).get("name");
                  const name = String(value).trim();
                  if (!name) return say("Enter a name");
                  const known = views.some(
                    (v) => v.name.toLowerCase() === name.toLowerCase(),
                  );
                  if (
                    known &&
                    !(await ask({
                      title: "Replace " + name + "?",
                      detail: "You already have a saved filter with this name.",
                      yes: "Replace",
                    }))
                  )
                    return;
                  change(
                    "views" + (known ? "?replace=true" : ""),
                    "PUT",
                    { name, ...current },
                    name + " saved",
                  );
                }}
              >
                <h2>Save filters</h2>
                <p>
                  Keeps the current search, filters and order, ready to use on
                  any device.
                </p>
                <label>
                  Name
                  <input
                    required
                    name="name"
                    maxLength={40}
                    placeholder="Such as Remote React jobs"
                  />
                </label>
                <B>Save filter</B>
              </form>
            )}
            {setting && (
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const value = new FormData(e.currentTarget).get("value");
                  change(modal + "/" + value, "PUT");
                }}
              >
                <h2>{setting.title}</h2>
                <label>
                  {setting.label}
                  <input
                    required
                    name="value"
                    type="number"
                    min={1}
                    max={setting.max}
                    defaultValue={setting.value}
                  />
                </label>
                <B>{setting.button}</B>
              </form>
            )}
            {modal === "job" && (
              <>
                <h2>{j.id ? "Edit application" : "Add application"}</h2>
                <form
                  className="stack"
                  // A closed section would hide the box that needs fixing.
                  onInvalidCapture={(e) => {
                    const more = (e.target as HTMLElement).closest("details");
                    if (more) more.open = true;
                  }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const { submitter } = e.nativeEvent as SubmitEvent;
                    const at = document.activeElement as HTMLElement;
                    const another = submitter?.id === "another";
                    // The form is locked while saving, which drops the cursor.
                    (another ? saveAndAdd() : save(j)).then(() =>
                      setTimeout(() => {
                        const first = dialog.current?.querySelector("input");
                        (another && !first?.value ? first : at)?.focus();
                      }),
                    );
                  }}
                >
                  {/* Locked while saving, so nothing typed meanwhile is lost. */}
                  <fieldset className="stack" disabled={busy}>
                    <datalist id="people">
                      {contacts.map((c) => (
                        <option key={c.name} value={c.name} />
                      ))}
                    </datalist>
                    {j.id ? (
                      <>
                        {group(sections[0])}
                        {terms()}
                        {group(sections[1])}
                        {rounds()}
                        {sections.slice(2).map(group)}
                      </>
                    ) : (
                      <>
                        <details className="more">
                          <summary>Fill from a job description</summary>
                          <div className="fields">
                            <p className="col-span-full">
                              Paste the text below. It is read on this device and
                              sent nowhere until you save the job.
                            </p>
                            {field("description")}
                            {hints()}
                          </div>
                        </details>
                        <div className="fields">
                          {quick
                            .filter((k) => k !== "outcome" || j.status === "Closed")
                            .map(field)}
                        </div>
                        {/* Ready when a job starts with notes, such as one from an email. */}
                        <details className="more" open={!!before.notes}>
                          <summary>More details</summary>
                          <div className="stack">
                            {sections
                              .map(([name, list]): [string, Key[]] => [
                                name,
                                list.filter((k) => !quick.includes(k) && k !== "description"),
                              ])
                              .map(group)}
                            {terms()}
                          </div>
                        </details>
                      </>
                    )}
                  </fieldset>
                  <div className="row savebar">
                    <div role="status" className="twin">
                      {twin && (
                        <>
                          <span>
                            <b>You already added this job.</b> {twin.company}
                            {twin.role && " · " + twin.role}, {standing(twin)}
                            {twin.applied && ", applied " + fmt(twin.applied)}
                          </span>
                          <button type="button" onClick={() => openTwin(twin)}>
                            Open it
                          </button>
                        </>
                      )}
                    </div>
                    <div className="tools">
                      <B disabled={busy}>Save application</B>
                      {!j.id && (
                        <B id="another" variant="outline" disabled={busy}>
                          Save and add another
                        </B>
                      )}
                    </div>
                    {j.url.match(/^https?:\/\//) && (
                      <a href={j.url} target="_blank" rel="noreferrer">
                        View posting
                      </a>
                    )}
                    {j.id && (
                      <B
                        type="button"
                        variant="danger"
                        onClick={async () =>
                          (await ask({
                            title: "Delete " + before.company + "?",
                            detail:
                              "This also deletes its history. You can undo it for 10 seconds.",
                            yes: "Delete",
                            danger: true,
                          })) &&
                          change("jobs/" + j.id, "DELETE", undefined, "Deleted", [j])
                        }
                      >
                        <Trash2 /> Delete
                      </B>
                    )}
                  </div>
                </form>
                {j.id && session.ai && (
                  <>
                    <h3>
                      <Sparkles /> AI assistant
                    </h3>
                    <p>
                      Save edits first. Running a tool sends the saved company,
                      role, job description and linked resume text to OpenAI.
                    </p>
                    <div className="tools">
                      {[
                        "Match & gaps",
                        "Tailor resume",
                        "Interview prep",
                        "Draft follow-up",
                      ].map((name, i) => (
                        <B
                          variant="outline"
                          key={name}
                          disabled={busy}
                          onClick={() =>
                            run(async () =>
                              answer(
                                (
                                  await api(
                                    "assist/" +
                                      j.id +
                                      "/" +
                                      ["match", "tailor", "prep", "email"][i],
                                    "POST",
                                  )
                                ).text,
                              ),
                            )
                          }
                        >
                          {name}
                        </B>
                      ))}
                    </div>
                    <div className="whitespace-pre-wrap">{ai}</div>
                  </>
                )}
                {j.id && (
                  <>
                    <h3>Activity history</h3>
                    {events
                      .filter((e) => e.job === j.id)
                      .map((e) => (
                        <p key={e.id}>
                          {new Date(e.updated * 1000).toLocaleString()} ·{" "}
                          {e.label}
                        </p>
                      ))}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {notice}
    </div>
  );
}
