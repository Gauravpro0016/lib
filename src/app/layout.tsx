import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { JoinModalProvider } from "@/components/JoinContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { JoinModal } from "@/components/JoinModal";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vidya Library — Your Space. Your Focus. Your Future.",
  description:
    "A peaceful, distraction-free self-study sanctuary with silent study halls, dedicated desks, high-speed Wi-Fi, and an interactive 3D architectural overview.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} dark h-full antialiased`}
    >
      <body className="relative flex min-h-dvh flex-col bg-black text-white selection:bg-white/25 selection:text-white">
        {/* Subtle Monochrome Architectural Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-black"
        >
          <div className="bg-architectural-grid absolute inset-0 opacity-60" />
          <div className="absolute -left-32 -top-40 h-[460px] w-[460px] rounded-full bg-white/[0.03] blur-[140px]" />
          <div className="absolute -right-24 top-1/3 h-[400px] w-[400px] rounded-full bg-white/[0.025] blur-[140px]" />
        </div>

        <JoinModalProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
          <JoinModal />
        </JoinModalProvider>
      </body>
    </html>
  );
}
