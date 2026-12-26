import {
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  Columns3,
  FileSpreadsheet,
  Files,
  ListTodo,
} from "lucide-react";
// What a visitor sees around the sign-in form.
export const Intro = () => (
  <div className="intro">
    <p className="brand">
      <img src="/icon.svg" alt="" /> Shortlist
    </p>
    <h1>Keep track of every job application</h1>
    <p>
      Shortlist is a free job application tracker. It shows what to do today,
      when to follow up and what gets replies, so nothing slips through.
    </p>
    <ul>
      {[
        "Bring your Excel or CSV list with you",
        "Works on your phone, tablet and laptop",
        "Private to your account, with no ads",
      ].map((x) => (
        <li key={x}>
          <Check /> {x}
        </li>
      ))}
    </ul>
  </div>
);
const features = [
  [ListTodo, "A plan for today", "Interviews, follow-ups and saved jobs to submit, in one short list."],
  [Columns3, "Every stage at a glance", "Follow each job from Saved to Offer in a searchable table or on a board."],
  [CalendarDays, "Follow-ups on time", "Get a suggestion when an application has had no reply for a while."],
  [ChartNoAxesCombined, "See what works", "Compare response rates by source, role and resume, and see how long replies take."],
  [FileSpreadsheet, "Your spreadsheet, improved", "Import Excel or CSV files. Importing again updates jobs instead of repeating them."],
  [Files, "The right resume", "Keep every version of your resume and see which one you sent."],
] as const;
const questions = [
  ["Is Shortlist free?", "Yes. It costs nothing, and there are no ads."],
  ["Can I use my own spreadsheet?", "Yes. Choose an Excel or CSV file, match its columns and check the result before anything is saved."],
  ["Who can see my applications?", "Other people who use this website cannot see your jobs or resumes. The privacy policy explains what is stored and why."],
  ["Do I need an invite?", "The person who runs this website may ask new accounts for an invite code. You can create an account first and enter the code after."],
  ["Can I take my data with me?", "Yes. Download all your jobs as an Excel file at any time. You can also delete your account and its data yourself."],
];
export const About = () => (
  <div className="about">
    <section>
      <img
        className="shot"
        src="/overview.webp"
        alt="The Shortlist overview page with a plan for today, application totals and a weekly goal"
        width={1440}
        height={900}
        loading="lazy"
      />
    </section>
    <section>
      <h2>Everything your job search needs</h2>
      <div className="features">
        {features.map(([Icon, name, text]) => (
          <div className="panel" key={name}>
            <Icon />
            <h3>{name}</h3>
            <p>{text}</p>
          </div>
        ))}
      </div>
    </section>
    <section>
      <h2>How to track your job applications</h2>
      <ol className="steps">
        <li>
          <h3>Add your jobs</h3>
          <p>Import a spreadsheet, or add a job with five quick fields.</p>
        </li>
        <li>
          <h3>Move them along</h3>
          <p>Change the stage as you apply, interview and hear back.</p>
        </li>
        <li>
          <h3>Follow your plan</h3>
          <p>Open Shortlist each day to see what needs your attention.</p>
        </li>
      </ol>
    </section>
    <section>
      <h2>Common questions</h2>
      {questions.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
    <footer>
      <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms</a>
    </footer>
  </div>
);
