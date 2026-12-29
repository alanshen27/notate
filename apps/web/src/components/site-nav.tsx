"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, Mark } from "@/components/logo";
import { PondBackdrop } from "@/components/pond-backdrop";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: routes.research, label: "Research" },
  { href: routes.models, label: "Models" },
  { href: routes.playground, label: "Playground" },
  { href: routes.clavier, label: "Clavier" },
];

export function SiteNav() {
  const pathname = usePathname();

  return (
    <header className="pointer-events-none sticky top-0 z-20 -mb-20 flex h-20 items-center justify-between px-6 sm:px-10">
      <div className="pointer-events-auto rounded-full bg-white py-1.5 pr-5 pl-2">
        <Logo />
      </div>
      <nav
        aria-label="Main"
        className="pointer-events-auto flex items-center gap-1 rounded-full bg-white p-1.5"
      >
        {LINKS.map((link) => {
          const current = pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "hidden rounded-full px-4 py-2 text-[0.95rem] md:inline",
                current ? "bg-wash" : "hover:bg-wash/60"
              )}
            >
              {link.label}
            </Link>
          );
        })}
        <Link href={routes.playground} className="pill pill-ink pill-sm">
          Try Prelude
        </Link>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative mt-auto overflow-hidden pt-72 text-white sm:pt-96">
      <PondBackdrop className="absolute inset-0 size-full" />
      <div className="relative mx-auto max-w-[1400px] px-6 pb-8 sm:px-10">
        <p className="font-display text-[clamp(2.75rem,8vw,7.5rem)] leading-[0.95]">
          What comes next?
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={routes.playground} className="pill pill-paper">
            Try Prelude
          </Link>
          <Link href={routes.research} className="pill pill-ink">
            Read the research
          </Link>
        </div>
        <nav
          aria-label="Footer"
          className="mt-16 flex flex-wrap gap-x-7 gap-y-3 rounded-[2rem] bg-white px-6 py-4 text-ink"
        >
          <span className="mr-auto flex items-center gap-2.5 font-medium">
            <Mark className="size-6" />
            notate
          </span>
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="hover:underline">
              {link.label}
            </Link>
          ))}
          <a href="https://github.com/alanshen27/notate" className="hover:underline">
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
