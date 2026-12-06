import Link from "next/link";
import { BookOpen } from "lucide-react";
import { CONTACT_INFO } from "@/data/library";

export function Footer() {
  return (
    <footer className="border-t border-white/15 bg-black pb-24 pt-10 md:pb-10">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-center lg:px-10">
        <div>
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-4.5 w-4.5 text-white" aria-hidden="true" />
            <span className="font-display text-base font-bold tracking-tight text-white">
              Vidya Library
            </span>
          </div>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-neutral-400">
            Your Space. Your Focus. Your Future. A calm, structured self-study
            sanctuary at {CONTACT_INFO.shortAddress}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <Link
            href="/"
            className="font-display uppercase tracking-[0.1em] text-neutral-400 transition-colors hover:text-white"
          >
            Home
          </Link>
          <Link
            href="/features"
            className="font-display uppercase tracking-[0.1em] text-neutral-400 transition-colors hover:text-white"
          >
            Features
          </Link>
          <Link
            href="/overview"
            className="font-display uppercase tracking-[0.1em] text-neutral-400 transition-colors hover:text-white"
          >
            3D Overview
          </Link>
          <Link
            href="/contact"
            className="font-display uppercase tracking-[0.1em] text-neutral-400 transition-colors hover:text-white"
          >
            Contact
          </Link>
        </div>
      </div>
    </footer>
  );
}
