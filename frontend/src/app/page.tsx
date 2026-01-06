"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center">
      {/* Hero Section */}
      <section className="text-center py-16 max-w-3xl">
        <h1 className="text-4xl md:text-5xl font-bold mb-4">
          Trustless Savings Circles
        </h1>
        <p className="text-xl text-muted-foreground mb-8">
          Join rotating savings groups powered by smart contracts.
          Build credit, save together, earn rewards through auctions.
        </p>
        <div className="flex gap-4 justify-center">
          <Link href="/browse">
            <Button size="lg">Browse ROSCAs</Button>
          </Link>
          <Link href="/create">
            <Button size="lg" variant="outline">Create ROSCA</Button>
          </Link>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl mb-16">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold">$0</CardTitle>
            <CardDescription>Total Saved</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold">0</CardTitle>
            <CardDescription>Active ROSCAs</CardDescription>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold">99.2%</CardTitle>
            <CardDescription>Completion Rate</CardDescription>
          </CardHeader>
        </Card>
      </section>

      {/* How It Works */}
      <section className="w-full max-w-4xl mb-16">
        <h2 className="text-2xl font-bold text-center mb-8">How It Works</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">1. Join</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Find a ROSCA that fits your budget. Stake collateral to join.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">2. Contribute</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Make monthly MNEE contributions to the shared pot.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">3. Bid</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Auction for early payout or wait for better terms.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">4. Earn</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Build on-chain credit and earn surplus from auctions.
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Features */}
      <section className="w-full max-w-4xl">
        <h2 className="text-2xl font-bold text-center mb-8">Key Features</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Auction-Based Payouts</CardTitle>
              <CardDescription>
                Need money urgently? Bid lower to get it first. Patient? Earn surplus from others&apos; bids.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>On-Chain Credit Score</CardTitle>
              <CardDescription>
                Build reputation by completing ROSCAs. Higher score = lower collateral requirements.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Collateral Protection</CardTitle>
              <CardDescription>
                Missed payments? Collateral covers it. No risk to other members.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>MNEE Stablecoin</CardTitle>
              <CardDescription>
                All transactions in USD-backed MNEE. No volatility, real value.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </section>
    </div>
  );
}
