import type { Metadata } from "next";
import "./style.css";
import { site } from "./site";
export const generateMetadata = (): Metadata => ({
  metadataBase: new URL(site()),
  title: "Shortlist | Job search",
  robots: { index: false },
});
export const viewport = { width: "device-width", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
