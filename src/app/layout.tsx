import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import { AssistantDrawer } from "@/components/AssistantDrawer";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BibloCite — Academic Citation & Bibliography Assistant",
  description:
    "Generate accurate academic citations, bibliographies, in-text references, and BibTeX across APA 7, MLA 9, IEEE, Chicago 17, Harvard, and Vancouver.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen min-w-0 flex-col overflow-x-hidden font-sans text-ink">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-3 pb-10 pt-3 sm:px-6 sm:pt-4 lg:px-8">
          {children}
        </main>
        <footer className="mt-auto px-4 pb-6 pt-2 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 border-t border-white/80 pt-4 text-xs text-ink-subtle sm:flex-row sm:items-center sm:justify-between">
            <p>
              <span className="font-semibold text-ink-muted">BibloCite</span>{" "}
              <span>· Academic Citation &amp; Bibliography Assistant</span>
            </p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:justify-end">
              <span>Designed &amp; developed by</span>
              <span className="font-semibold text-ink-muted">Sunny Agrawal</span>
              <span aria-hidden="true">·</span>
              <a
                href="https://buildwithsunny.pages.dev"
                target="_blank"
                rel="noreferrer"
                className="font-medium text-ink-muted transition hover:text-ink"
              >
                buildwithsunny.pages.dev ↗
              </a>
            </div>
          </div>
        </footer>
        <AssistantDrawer />
      </body>
    </html>
  );
}
