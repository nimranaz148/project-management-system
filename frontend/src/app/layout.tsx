import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// One typeface everywhere (as Linear, Vercel and most top SaaS do); headings use tighter tracking
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ProjectCamp: AI-native project management",
  description: "Plan, track and ship work with an AI teammate that learns how your team works. Boards, sprints, forecasts and an AI inbox in one calm workspace.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col font-sans bg-white text-slate-900">
        {children}
      </body>
    </html>
  );
}
