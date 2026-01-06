import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import { ConnectButton } from "@/components/connect-button";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ROSCA Protocol - Trustless Savings Circles",
  description: "Decentralized rotating savings and credit association with auction-based payouts on Ethereum",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen`}>
        <Providers>
          <header className="border-b">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-8">
                <Link href="/" className="font-bold text-xl">
                  ROSCA Protocol
                </Link>
                <nav className="hidden md:flex items-center gap-6">
                  <Link href="/browse" className="text-sm text-muted-foreground hover:text-foreground">
                    Browse
                  </Link>
                  <Link href="/create" className="text-sm text-muted-foreground hover:text-foreground">
                    Create
                  </Link>
                  <Link href="/profile" className="text-sm text-muted-foreground hover:text-foreground">
                    Profile
                  </Link>
                </nav>
              </div>
              <ConnectButton />
            </div>
          </header>
          <main className="container mx-auto px-4 py-8">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
