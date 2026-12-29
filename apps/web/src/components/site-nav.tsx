"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DotEdge } from "@/components/dot-edge";
import { Logo, Mark } from "@/components/logo";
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
                current ? "bg-neutral-200/80" : "hover:bg-neutral-100"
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
    <footer className="mt-auto pt-24">
      <DotEdge color="#000" />
      <div className="bg-black px-6 pt-16 pb-10 text-white sm:px-10">
        <div className="mx-auto max-w-[1320px]">
          <p className="font-dot text-[clamp(2.75rem,9vw,8.5rem)] leading-[0.95]">
            What comes next?
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href={routes.playground} className="pill pill-paper">
              Try Prelude
            </Link>
            <Link href={routes.research} className="pill pill-dim">
              Read the research
            </Link>
          </div>
          <nav
            aria-label="Footer"
            className="mt-24 flex flex-wrap gap-x-7 gap-y-3 text-neutral-400"
          >
            <span className="mr-auto flex items-center gap-2.5 text-white">
              <Mark className="size-7" />
              notate
            </span>
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} className="hover:text-white">
                {link.label}
              </Link>
            ))}
            <a href="https://github.com/alanshen27/notate" className="hover:text-white">
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
