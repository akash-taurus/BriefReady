import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "BriefReady — Evidence-Grounded Project Briefs",
  description:
    "Turn vague client project requests into evidence-grounded, editable briefs with verbatim quote verification and plain-text follow-up questions.",
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem("briefready:theme:v1");
    var theme = saved === "dark" || saved === "light"
      ? saved
      : (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    document.documentElement.dataset.theme = theme;
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
