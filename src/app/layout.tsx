import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Newsreader } from "next/font/google";
import Link from "next/link";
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
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/80 pt-4 text-xs text-ink-subtle">
            <p className="whitespace-nowrap">
              <span className="font-semibold text-ink-muted">BibloCite</span>{" "}
              <span className="hidden sm:inline">
                · Academic Citation &amp; Bibliography Assistant
              </span>
            </p>
            <span className="hidden text-gray-300 sm:inline">·</span>
            <Link
              href="/docs"
              className="whitespace-nowrap font-medium transition hover:text-aurora-ink"
            >
              Developers
            </Link>
          </div>
        </footer>
        <AssistantDrawer />
      </body>
    </html>
  );
}
