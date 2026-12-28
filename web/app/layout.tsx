import type { Metadata } from "next";
import localFont from "next/font/local";
import "./style.css";
import { site } from "./site";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(site()),
  title: "Shortlist | Job search",
  robots: { index: false },
});
const figtree = localFont({
  src: "./fonts/figtree.woff2",
  weight: "300 900",
  variable: "--figtree",
});
// Only downloaded for names with letters such as ł or ő.
const more = localFont({
  src: "./fonts/figtree-more.woff2",
  weight: "300 900",
  variable: "--more",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+100-130, U+132-151, U+154-17E, U+1CD-1CE, U+218-21B, U+1E80-1E85, U+1E9E, U+1EF2-1EF3" }],
});
export const viewport = { width: "device-width", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${more.variable}`}>
      <body>{children}</body>
    </html>
  );
}
