import Link from "next/link";
import { CONTACT_INFO } from "@/data/library";
import { VidyaLogo } from "./VidyaLogo";

export function Footer() {
  return (
    <footer className="border-t border-[#e5dec8] bg-[#ece6da]/65 pb-24 pt-10 md:pb-10">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col justify-between gap-8 px-4 sm:px-6 md:flex-row md:items-center lg:px-10">
        <div>
          <Link href="/" className="group inline-flex items-center">
            <VidyaLogo size="sm" />
          </Link>
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#6d6554]">
            Your Space. Your Focus. Your Future. A calm, structured self-study
            sanctuary at {CONTACT_INFO.shortAddress}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <Link
            href="/"
            className="font-display font-medium text-[#6d6554] transition-colors hover:text-[#15130e]"
          >
            Home
          </Link>
          <Link
            href="/features"
            className="font-display font-medium text-[#6d6554] transition-colors hover:text-[#15130e]"
          >
            Features
          </Link>
          <Link
            href="/seats"
            className="font-display font-medium text-[#6d6554] transition-colors hover:text-[#15130e]"
          >
            Seats
          </Link>
          <Link
            href="/overview"
            className="font-display font-medium text-[#6d6554] transition-colors hover:text-[#15130e]"
          >
            3D Overview
          </Link>
          <Link
            href="/contact"
            className="font-display font-medium text-[#6d6554] transition-colors hover:text-[#15130e]"
          >
            Contact
          </Link>
        </div>
      </div>
    </footer>
  );
}
