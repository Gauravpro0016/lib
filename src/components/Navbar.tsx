"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Armchair, Box, Home, LayoutGrid, Mail } from "lucide-react";
import { VidyaLogo } from "./VidyaLogo";

const NAV_ITEMS = [
  { href: "/", label: "Home", mobileLabel: "Home", icon: Home },
  { href: "/features", label: "Features", mobileLabel: "Features", icon: LayoutGrid },
  { href: "/seats", label: "Seats", mobileLabel: "Seats", icon: Armchair },
  { href: "/overview", label: "3D Overview", mobileLabel: "3D View", icon: Box },
  { href: "/contact", label: "Contact", mobileLabel: "Contact", icon: Mail },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <>
      {/* Floating Pill TopAppBar (jtakeit editorial style) */}
      <header className="pointer-events-none sticky top-0 z-50 w-full px-4 pt-3 sm:px-6">
        <div className="pointer-events-auto mx-auto flex w-full max-w-[76rem] items-center justify-between gap-3 rounded-full bg-[#fffdf7]/80 px-3 py-1.5 pl-4 backdrop-blur-xl shadow-[0_0_0_1px_rgba(21,19,14,0.08),inset_0_1px_0_rgba(255,255,255,0.78),0_10px_30px_-20px_rgba(60,45,20,0.35)]">
          <Link
            href="/"
            className="group inline-flex items-center text-[#15130e] transition-opacity hover:opacity-90"
          >
            <VidyaLogo size="md" showSubtitle />
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`font-display inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors duration-150 ${
                    isActive
                      ? "bg-[#eae5dd] text-[#15130e]"
                      : "text-[#6d6554] hover:bg-[#eae5dd]/70 hover:text-[#15130e]"
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-[#0e7a51]"
                    />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Trailing Pill Action */}
          <Link
            href="/seats"
            className="btn-neon-horizon font-display inline-flex items-center gap-1.5 px-4 py-2.5 text-[13px] font-semibold sm:px-5"
          >
            <Armchair className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Book Seat</span>
          </Link>
        </div>
      </header>

      {/* Mobile BottomNavBar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-[#e5dec8] bg-[#fffdf7]/95 px-2 py-2 backdrop-blur-xl md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-1.5 py-1.5 transition-all duration-150 ${
                isActive
                  ? "bg-[#eae5dd] text-[#15130e]"
                  : "text-[#6d6554] hover:bg-[#eae5dd]/60 hover:text-[#15130e]"
              }`}
            >
              <Icon
                className={`h-5 w-5 ${isActive ? "text-[#0e7a51]" : ""}`}
                aria-hidden="true"
              />
              <span className="font-display mt-0.5 text-[10px] font-semibold tracking-tight">
                {item.mobileLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
