import "./style.css";
export const metadata = { title: "Shortlist | Job search" };
export const viewport = { width: "device-width", viewportFit: "cover" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
