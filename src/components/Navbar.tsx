"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Library, Sparkles } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Studio", icon: Sparkles },
  { href: "/library", label: "Library", icon: Library },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 px-3 pb-2 pt-3 sm:px-6 sm:pt-4 lg:px-8">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-3">
        <Link
          href="/"
          className="aurora-pill flex shrink-0 items-center gap-2 px-3 py-2 transition hover:scale-[1.01] sm:gap-2.5 sm:px-3.5"
        >
          <span
            className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white shadow-sm"
            style={{
              backgroundImage: "linear-gradient(135deg, #7C3AED, #0EA5E9)",
            }}
          >
            B
          </span>
          <span className="whitespace-nowrap text-sm font-bold tracking-tight text-ink">
            BibloCite
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="aurora-pill flex max-w-full items-center gap-0.5 p-1 sm:gap-1"
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                style={
                  active
                    ? {
                        backgroundImage:
                          "linear-gradient(135deg, #7C3AED, #6366F1)",
                      }
                    : undefined
                }
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition sm:gap-1.5 sm:px-3.5 sm:text-sm ${
                  active
                    ? "text-white shadow-sm"
                    : "text-ink-muted hover:bg-aurora-soft/60 hover:text-aurora-ink"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
