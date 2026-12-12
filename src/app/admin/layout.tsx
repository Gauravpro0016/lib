import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vidya Desk — Restricted Admin Console",
  description: "Isolated administrative portal for Vidya Library.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
