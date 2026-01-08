"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { useAllROSCAs } from "@/hooks/useContracts";

// Animated counter
function AnimatedCounter({ end, duration = 2000, prefix = "", suffix = "" }: {
  end: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
}) {
  const [count, setCount] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.1 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let startTime: number;
    const animate = (currentTime: number) => {
      if (!startTime) startTime = currentTime;
      const progress = Math.min((currentTime - startTime) / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 4);
      setCount(Math.floor(easeOut * end));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [isVisible, end, duration]);

  return (
    <span ref={ref}>
      {prefix}{count.toLocaleString()}{suffix}
    </span>
  );
}

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const { data: roscaAddresses } = useAllROSCAs();
  const activeRoscas = roscaAddresses ? (roscaAddresses as string[]).length : 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div>
      {/* Hero Section */}
      <section className="py-16 md:py-24">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 h-7 px-3 rounded-full bg-slate-100 text-slate-600 text-sm font-medium mb-6">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Powered by Smart Contracts
          </div>

          <h1 className="text-3xl md:text-5xl font-semibold text-slate-900 mb-5 tracking-tight">
            Trustless Savings Circles,{" "}
            <span className="text-blue-600">Reimagined</span>
          </h1>

          <p className="text-lg text-slate-600 max-w-2xl mx-auto mb-8">
            Join rotating savings groups powered by Ethereum. Build credit, save together,
            and earn rewards through auctions.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/browse">
              <button className="h-11 px-6 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors">
                Browse Circles
              </button>
            </Link>
            <Link href="/create">
              <button className="h-11 px-6 rounded-md bg-slate-100 text-slate-700 font-medium hover:bg-slate-200 transition-colors">
                Create Circle
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-lg border border-slate-200 p-6 text-center">
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center mx-auto mb-3">
                <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-2xl font-semibold text-slate-900 mb-1">
                <AnimatedCounter end={125000} prefix="$" />
              </p>
              <p className="text-sm text-slate-500">Total Value Locked</p>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 p-6 text-center">
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center mx-auto mb-3">
                <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <p className="text-2xl font-semibold text-slate-900 mb-1">
                <AnimatedCounter end={activeRoscas || 12} />
              </p>
              <p className="text-sm text-slate-500">Active Circles</p>
            </div>

            <div className="bg-white rounded-lg border border-slate-200 p-6 text-center">
              <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center mx-auto mb-3">
                <svg className="w-5 h-5 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-2xl font-semibold text-slate-900 mb-1">
                <AnimatedCounter end={99} suffix="%" />
              </p>
              <p className="text-sm text-slate-500">Completion Rate</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="py-16">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-semibold text-slate-900 mb-2">How It Works</h2>
            <p className="text-slate-600">Join a savings circle in four simple steps</p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[
              { step: 1, title: "Join", description: "Find a circle and stake collateral" },
              { step: 2, title: "Contribute", description: "Make regular MNEE contributions" },
              { step: 3, title: "Bid", description: "Auction for early payout" },
              { step: 4, title: "Earn", description: "Build credit and earn rewards" },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-10 h-10 rounded-full bg-slate-900 text-white text-sm font-medium flex items-center justify-center mx-auto mb-3">
                  {item.step}
                </div>
                <h3 className="text-sm font-medium text-slate-900 mb-1">{item.title}</h3>
                <p className="text-xs text-slate-500">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-slate-50 -mx-6 px-6 rounded-lg">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-semibold text-slate-900 mb-2">Why ROSCA Protocol?</h2>
            <p className="text-slate-600">Traditional savings circles, supercharged with blockchain</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[
              {
                title: "Auction-Based Payouts",
                description: "Need money urgently? Bid lower to get it first. Patient savers earn surplus.",
              },
              {
                title: "On-Chain Credit Score",
                description: "Build reputation by completing ROSCAs. Higher score means lower collateral.",
              },
              {
                title: "Collateral Protection",
                description: "Smart contracts ensure missed payments are covered automatically.",
              },
              {
                title: "MNEE Stablecoin",
                description: "All transactions use USD-backed MNEE. Real value, no volatility.",
              },
            ].map((feature) => (
              <div key={feature.title} className="bg-white rounded-lg border border-slate-200 p-5">
                <h3 className="text-sm font-medium text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-sm text-slate-500">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="py-16">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="text-2xl font-semibold text-slate-900 mb-3">Ready to Start Saving?</h2>
          <p className="text-slate-600 mb-6">
            Join savers building wealth together with trustless savings circles.
          </p>
          <Link href="/browse">
            <button className="h-11 px-6 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors">
              Get Started
            </button>
          </Link>
        </div>
      </section>
    </div>
  );
}
