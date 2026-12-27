import { Contact, Legal, operator } from "../legal";
export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy Policy | Shortlist" };
// The owner can turn off the Gmail and Calendar connection.
const mail = () => (process.env.GMAIL_CALENDAR || "").trim().toLowerCase() !== "no";
export default function Privacy() {
  const on = mail();
  return (
    <Legal title="Privacy Policy">
      <section className="summary">
        <h2>The short version</h2>
        <ul>
          <li>We use your information only to run your job tracker.</li>
          <li>We don&apos;t sell it, show ads or use analytics or tracking tools.</li>
          <li>Other users can&apos;t see your jobs or resumes.</li>
          <li>You can delete your account and its data yourself at any time.</li>
        </ul>
      </section>
      <p>
        This website is run by {operator()} (&ldquo;we&rdquo;) as an independent personal
        project. This policy explains what this website collects, why, and what you can do about it.
      </p>

      <h2>1. What we collect</h2>
      <h3>Information you give us</h3>
      <ul>
        <li><b>Account:</b> your name, email address and password. We store only a salted hash of your password, never the password itself.</li>
        <li><b>Job search:</b> companies, roles, dates, pay, notes, recruiter details, sponsorship notes and anything else you type or import.</li>
        <li><b>Resumes:</b> the files you upload and the text we extract from them.</li>
      </ul>
      <p>
        Please don&apos;t add things a job tracker doesn&apos;t need, such as government ID
        numbers, bank details or passwords. If you add details about other people, such as
        recruiters, add only what you need.
      </p>
      <h3>Information from Google, if you choose to use it</h3>
      <ul>
        <li><b>Continue with Google:</b> your name, email address and Google account ID. We never see your Google password.</li>
        {on && <li><b>Gmail and Calendar (a separate, optional connection):</b> see section 4.</li>}
      </ul>
      <h3>Information collected automatically</h3>
      <ul>
        <li>Your IP address is used briefly in memory to limit repeated sign-ins and sign-ups. The server may also keep short technical logs to fix problems and prevent abuse.</li>
      </ul>

      <h2>2. How we use it</h2>
      <p>
        We use your information to sign you in, show and organize your job search, provide
        features you turn on, keep the website secure and answer your messages. We don&apos;t
        use it for advertising, build marketing profiles or use it to train AI models.
      </p>

      <h2>3. Who can see it</h2>
      <p>Other users can&apos;t see your information. It is shared only with:</p>
      <ul>
        <li><b>Hosting provider:</b> the website and its backups are stored with the company that hosts it. When it runs on Amazon Web Services, the data is stored in the United States.</li>
        <li><b>Google:</b> only if you use Google sign-in{on && " or connect Gmail and Calendar"}.</li>
        <li><b>OpenAI:</b> only when AI tools are available and you click one. We then send that job&apos;s company, role, description and the text of the linked resume.</li>
        <li><b>Authorities:</b> if the law requires it, or to protect someone from serious harm.</li>
      </ul>
      <p>
        The administrator of this website has technical access to the database and backups. That access is used only to run, fix and secure the website.
      </p>

      <h2 id="google">4. Google user data</h2>
      {on ? (
        <>
          <p>If you connect Gmail and Calendar, we:</p>
          <ul>
            <li>look for recent messages whose subject suggests a job application, interview, opportunity or offer;</li>
            <li>read each message&apos;s subject, sender and short preview, and save only the subject, sender and a suggested stage;</li>
            <li>add a Calendar event only when you ask us to; and</li>
            <li>store an encrypted access token so this keeps working until you disconnect.</li>
          </ul>
          <p>We never send, change or delete your email.</p>
        </>
      ) : (
        <p>
          We use Google only to sign you in. This website does not read your Gmail or Calendar. If
          you connected them before this was turned off, the encrypted access token and saved email
          suggestions stay until you disconnect, but they are not used.
        </p>
      )}
      <p>
        Our use and transfer of information received from Google APIs follows the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">
          Google API Services User Data Policy
        </a>
        , including the Limited Use requirements. We don&apos;t use Google user data for ads,
        sell it, send it to AI services or let people read it, except with your permission, for
        security, or where the law requires it.
      </p>
      <p>
        You can disconnect in Settings, which removes the token and saved email suggestions, or at{" "}
        <a href="https://myaccount.google.com/connections">your Google Account</a>.
      </p>

      <h2>5. Cookies</h2>
      <p>We use only what the website needs to work, so there is no cookie banner:</p>
      <ul>
        <li><b>session:</b> keeps you signed in for up to 7 days.</li>
        <li><b>oauth:</b> protects Google sign-in and lasts up to 10 minutes.</li>
        <li><b>theme:</b> a browser setting that remembers light or dark mode.</li>
      </ul>

      <h2>6. How long we keep it</h2>
      <ul>
        <li>We keep your information while you have an account.</li>
        <li>If this website asks for an invite code and you don&apos;t enter one, your new account is deleted after about 7 days.</li>
        <li>When you delete a job, resume or account, it is removed from the live database right away.</li>
        <li>Copies may remain in backups for a limited time. On our standard hosted setup, daily backups are deleted after about 14 days.</li>
        <li>If this website closes, we will try to give you notice so you can export your data first.</li>
      </ul>

      <h2>7. How we protect it</h2>
      <p>
        We use HTTPS on the hosted website, hashed passwords, limits on failed sign-ins, encrypted
        Google tokens and checks that keep each account separate. No website is completely secure.
        If a breach affects your information, we will notify you as the law requires.
      </p>

      <h2>8. Your choices and rights</h2>
      <ul>
        <li><b>See and correct</b> your information in the app.</li>
        <li><b>Download</b> your jobs with Export, and your resumes from the Resumes page.</li>
        <li><b>Delete</b> your account and data in Settings.</li>
        <li><b>Disconnect</b> Google at any time.</li>
      </ul>
      <p>
        Depending on where you live, you may have more rights, such as asking for a copy of your
        data, objecting to its use or complaining to a privacy regulator. Contact us to use them. We
        won&apos;t treat you differently for asking.
      </p>

      <h2>9. Children</h2>
      <p>Shortlist is not for anyone under 16, and we don&apos;t knowingly collect their information.</p>

      <h2>10. Changes and contact</h2>
      <p>
        If we change this policy, we will update the date above, and tell you in the app or by email
        about important changes. Questions or requests: <Contact />.
      </p>
    </Legal>
  );
}
