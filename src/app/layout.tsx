import type { Metadata } from "next";
import { Geist_Mono, Poppins } from "next/font/google";
import { AppHeader } from "@/components/app-header";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SDR Console · Ads That Converts",
  description: "Prospect calling workflow and dual-window appointment scheduler.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${poppins.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <TooltipProvider delay={400}>
          <AppHeader />
          <div className="flex-1">{children}</div>
        </TooltipProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
