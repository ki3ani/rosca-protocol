import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { Providers } from "@/components/providers";
import { ConnectButton } from "@/components/connect-button";
import Link from "next/link";
import "./globals.css";

const roboto = Roboto({
  variable: "--font-roboto",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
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
      <body
        suppressHydrationWarning
        className={`${roboto.variable} font-sans antialiased min-h-screen bg-md-background text-md-on-background`}
      >
        <Providers>
          {/* Header */}
          <header className="sticky top-0 z-50 border-b border-md-outline-variant/50 bg-md-surface/80 backdrop-blur-md">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
              <div className="flex items-center gap-8">
                {/* Logo */}
                <Link href="/" className="flex items-center gap-3 group">
                  <div className="w-10 h-10 rounded-2xl bg-md-primary flex items-center justify-center shadow-sm group-hover:shadow-md transition-shadow duration-300">
                    <span className="text-md-on-primary font-bold text-lg">R</span>
                  </div>
                  <span className="font-medium text-xl hidden sm:inline">
                    ROSCA
                  </span>
                </Link>

                {/* Navigation */}
                <nav className="hidden md:flex items-center gap-1">
                  <Link
                    href="/browse"
                    className="px-4 py-2 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-primary/8 transition-colors duration-200"
                  >
                    Browse
                  </Link>
                  <Link
                    href="/create"
                    className="px-4 py-2 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-primary/8 transition-colors duration-200"
                  >
                    Create
                  </Link>
                  <Link
                    href="/profile"
                    className="px-4 py-2 rounded-full text-sm font-medium text-md-on-surface-variant hover:bg-md-primary/8 transition-colors duration-200"
                  >
                    Profile
                  </Link>
                </nav>
              </div>

              <div className="flex items-center gap-3">
                <ConnectButton />
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="container mx-auto px-4 py-8">
            {children}
          </main>

          {/* Footer */}
          <footer className="border-t border-md-outline-variant/50 py-8 mt-16 bg-md-surface-container-low">
            <div className="container mx-auto px-4">
              <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-md-primary flex items-center justify-center">
                    <span className="text-md-on-primary font-bold text-sm">R</span>
                  </div>
                  <span className="text-sm text-md-on-surface-variant">
                    Built for the MNEE Hackathon 2026
                  </span>
                </div>
                <div className="flex items-center gap-6 text-sm text-md-on-surface-variant">
                  <Link href="/browse" className="hover:text-md-primary transition-colors duration-200">
                    Browse
                  </Link>
                  <Link href="/create" className="hover:text-md-primary transition-colors duration-200">
                    Create
                  </Link>
                  <Link href="/profile" className="hover:text-md-primary transition-colors duration-200">
                    Profile
                  </Link>
                </div>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
