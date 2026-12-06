"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Box, Home, LayoutGrid, Mail } from "lucide-react";
import { VidyaLogo } from "./VidyaLogo";

const NAV_ITEMS = [
  { href: "/", label: "Home", mobileLabel: "Home", icon: Home },
  { href: "/features", label: "Features", mobileLabel: "Features", icon: LayoutGrid },
  { href: "/overview", label: "3D Overview", mobileLabel: "3D View", icon: Box },
  { href: "/contact", label: "Contact", mobileLabel: "Contact", icon: Mail },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <>
      {/* Sticky TopAppBar */}
      <header className="sticky top-0 z-50 w-full border-b border-white/15 bg-black/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link
            href="/"
            className="group inline-flex items-center text-white transition-opacity hover:opacity-90"
          >
            <VidyaLogo size="md" showSubtitle />
          </Link>

          {/* Desktop Navigation */}
          <nav aria-label="Primary" className="hidden items-center gap-2 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`font-display rounded-lg px-3.5 py-2 text-xs font-medium uppercase tracking-[0.1em] transition-all duration-150 ${
                    isActive
                      ? "border border-white/40 bg-white/12 text-white"
                      : "border border-transparent text-neutral-400 hover:border-white/15 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Trailing Action */}
          <Link
            href="/overview"
            className="btn-neon-horizon font-display inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] sm:px-5 sm:py-2.5"
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>3D Room</span>
          </Link>
        </div>
      </header>

      {/* Mobile BottomNavBar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-around border-t border-white/15 bg-black/95 px-2 py-2 backdrop-blur-xl md:hidden"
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
              className={`flex min-w-[68px] flex-col items-center justify-center rounded-xl px-3 py-1.5 transition-all duration-150 ${
                isActive
                  ? "border border-white/35 bg-white/15 text-white"
                  : "text-neutral-400 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span className="font-display mt-0.5 text-[10px] font-semibold uppercase tracking-[0.1em]">
                {item.mobileLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
