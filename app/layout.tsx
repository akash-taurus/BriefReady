import type { ReactNode } from "react";

export const metadata = {
  title: "BriefReady",
  description:
    "Turning vague project requests into evidence-grounded, editable briefs without silent AI assumptions.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
