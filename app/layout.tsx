import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Slot Gaffe Generator",
  description: "Reel-strip driven gaffe / forcer generator for slot-game QA",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
