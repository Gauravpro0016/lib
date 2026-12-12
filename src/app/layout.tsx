import type { Metadata } from "next";
import { JetBrains_Mono, Schibsted_Grotesk } from "next/font/google";
import "./globals.css";
import { SiteChrome } from "@/components/SiteChrome";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vidya Library — Your Space. Your Focus. Your Future.",
  description:
    "A peaceful, distraction-free self-study sanctuary with silent study halls, dedicated desks, high-speed Wi-Fi, 3D overview, and live seat booking.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${schibsted.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="relative flex min-h-dvh flex-col bg-[#f6f1e7] text-[#15130e] selection:bg-[#15130e] selection:text-[#f6f1e7]">
        {/* Subtle Warm Paper Architectural Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#f6f1e7]"
        >
          <div className="bg-architectural-grid absolute inset-0 opacity-75" />
          <div className="absolute -left-32 -top-40 h-[460px] w-[460px] rounded-full bg-[#fffdf7]/80 blur-[120px]" />
          <div className="absolute -right-24 top-1/3 h-[420px] w-[420px] rounded-full bg-[#e9f0e6]/55 blur-[130px]" />
        </div>

        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
