import Link from "next/link";
import { ReactNode } from "react";

// Whoever runs this copy of the app sets these in .env.
export const operator = () => process.env.SITE_OPERATOR || "the person who runs this website";
export function Contact() {
  const email = process.env.SITE_CONTACT;
  return email ? (
    <a href={"mailto:" + email}>{email}</a>
  ) : (
    <>the person who gave you access to this website</>
  );
}
export function Legal({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="legal">
      <Link href="/">← Back to Shortlist</Link>
      <h1>{title}</h1>
      <p>Last updated: December 25, 2026</p>
      {children}
      <hr />
      <nav aria-label="Legal">
        <Link href="/privacy">Privacy Policy</Link> · <Link href="/terms">Terms</Link>
      </nav>
    </main>
  );
}
