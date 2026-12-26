import Link from "next/link";
import { Contact, Legal, operator } from "../legal";
export const dynamic = "force-dynamic";
export const metadata = { title: "Terms and Conditions | Shortlist" };
export default function Terms() {
  return (
    <Legal title="Terms and Conditions">
      <section className="summary">
        <h2>The short version</h2>
        <ul>
          <li>Shortlist is a free personal project, provided as it is.</li>
          <li>Your content stays yours.</li>
          <li>Keep your own copy of anything important.</li>
          <li>Use it lawfully and respect other people&apos;s accounts.</li>
        </ul>
      </section>
      <p>
        These terms are an agreement between you and {operator()} (&ldquo;we&rdquo;) for using this
        website. By creating an account, you agree to them and to the{" "}
        <Link href="/privacy">Privacy Policy</Link>. If you don&apos;t agree, please don&apos;t use it.
      </p>

      <h2>1. Your account</h2>
      <ul>
        <li>You must be at least 16 and give accurate account details.</li>
        <li>Keep your password and any invite link private. You are responsible for what happens in your account.</li>
        <li>Tell us quickly if you think someone else has used it.</li>
        <li>Each account has limited storage, and we may limit or pause new accounts.</li>
        <li>There is currently no password reset, so store your password safely.</li>
      </ul>

      <h2>2. Your content</h2>
      <p>
        You own the jobs, notes, resumes and other content you add. You allow us to store, copy and
        process it only as needed to run the features you use. Add only content you have the right to use.
      </p>

      <h2>3. Acceptable use</h2>
      <p>Don&apos;t:</p>
      <ul>
        <li>break the law or violate someone else&apos;s rights or privacy;</li>
        <li>try to access another person&apos;s account or data;</li>
        <li>upload malware, or test, overload or disrupt the website without permission; or</li>
        <li>use bots to create accounts or resell access.</li>
      </ul>

      <h2>4. Suggestions, AI and other services</h2>
      <p>
        Email suggestions, fit scores and AI drafts can be wrong. Check them before you rely on them.
        They are not career, legal or immigration advice. Google, OpenAI and other services have
        their own terms, and we don&apos;t control them. We don&apos;t promise interviews, offers or any other result.
      </p>

      <h2>5. Availability</h2>
      <p>
        We may change, pause or close the website. We will try to give notice before closing it. It may
        have mistakes, downtime or data loss, so export your jobs regularly and keep your original resumes.
      </p>

      <h2>6. Ending your account</h2>
      <p>
        You can delete your account in Settings at any time. We may suspend or remove an account that
        breaks these terms or puts others at risk. Where reasonable, we will tell you first.
      </p>

      <h2>7. Disclaimer and liability</h2>
      <p>
        To the extent the law allows, the website is provided &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo;, without warranties, and we are not liable for indirect losses, lost data or lost
        opportunities from using it. Nothing here limits rights or liability that the law does not allow to be limited.
      </p>

      <h2>8. Changes, law and contact</h2>
      <p>
        If we make important changes to these terms, we will tell you in the app or by email before they
        apply. If you don&apos;t agree, you can delete your account. The laws where the administrator
        of this website is based apply, along with any consumer protections where you live. If part of these terms can&apos;t be
        enforced, the rest still applies. Questions: <Contact />.
      </p>
    </Legal>
  );
}
