import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "BriefReady — Detect project failures before development begins",
  description:
    "Compiler-inspired, knowledge-grounded requirement engineering platform by CodeMantra. AI proposes. Algorithms verify. People approve.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
