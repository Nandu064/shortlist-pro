import type { Metadata } from "next";
import { cookies } from "next/headers";
import Tracker, { type Session } from "./tracker";
import { about, headline, listed, name, site } from "./site";
export const dynamic = "force-dynamic";
const title = headline + " | " + name;
export function generateMetadata(): Metadata {
  return {
    title,
    description: about,
    alternates: { canonical: "/" },
    robots: { index: listed(), follow: listed() },
    openGraph: { title, description: about, url: "/", siteName: name, type: "website", locale: "en_US" },
    twitter: { card: "summary_large_image", title, description: about },
    verification: { google: process.env.GOOGLE_SITE_VERIFICATION || undefined },
  };
}
// A visitor without a sign-in gets the whole front page at once, which is also
// what search engines read. The browser asks again, so a failure here is fine.
async function visitor(): Promise<Session | undefined> {
  if ((await cookies()).has("session")) return;
  try {
    const res = await fetch(
      (process.env.API_URL || "http://127.0.0.1:8000") + "/api/session",
      { cache: "no-store", signal: AbortSignal.timeout(2000) },
    );
    if (res.ok) return await res.json();
  } catch {}
}
export default async function Page() {
  const app = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    description: about,
    url: site() + "/",
    image: site() + "/overview.webp",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(app).replace(/</g, "\\u003c"),
        }}
      />
      <Tracker visitor={await visitor()} />
    </>
  );
}
