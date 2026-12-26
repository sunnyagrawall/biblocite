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
      <body className="flex min-h-screen flex-col font-sans text-ink">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-10 pt-4 sm:px-6 lg:px-8">
          {children}
        </main>
        <footer className="mt-auto px-4 pb-6 pt-2 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl border-t border-white/80 pt-4">
            <div className="flex flex-col gap-4 rounded-2xl border border-slate-600/80 bg-[#142548] px-4 py-4 text-white shadow-lg sm:flex-row sm:items-center sm:px-6">
              <div
                aria-hidden="true"
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-blue-300/40 bg-gradient-to-br from-blue-500/80 via-indigo-500/80 to-slate-900 text-3xl font-black text-white shadow-inner"
              >
                <span className="-rotate-12">↗</span>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-blue-300">
                  Website Credits
                </p>
                <p className="mt-1 text-sm text-blue-50">
                  Designed &amp; developed by{" "}
                  <span className="text-lg font-bold text-white">
                    Sunny Agrawal
                  </span>
                </p>
                <div className="mt-2 flex flex-col gap-1 text-xs text-blue-200 sm:flex-row sm:items-center sm:gap-6">
                  <a
                    href="mailto:info.buildwithsunny@gmail.com"
                    className="transition hover:text-white"
                  >
                    info.buildwithsunny@gmail.com
                  </a>
                  <a
                    href="https://buildwithsunny.pages.dev"
                    target="_blank"
                    rel="noreferrer"
                    className="transition hover:text-white"
                  >
                    buildwithsunny.pages.dev ↗
                  </a>
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-ink-subtle">
              <span className="font-semibold text-ink-muted">BibloCite</span>{" "}
              <span className="hidden sm:inline">
                · Academic Citation &amp; Bibliography Assistant
              </span>
            </p>
          </div>
        </footer>
        <AssistantDrawer />
      </body>
    </html>
  );
}
