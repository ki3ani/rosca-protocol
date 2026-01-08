"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import { useAllROSCAs } from "@/hooks/useContracts";

// Animated counter with intersection observer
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
    <span ref={ref} className="number-display">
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
    <div className="relative">
      {/* Organic blur shapes - signature MD3 effect */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="blur-shape blur-shape-primary w-[600px] h-[600px] -top-40 -right-40 opacity-20" />
        <div className="blur-shape blur-shape-tertiary w-[400px] h-[400px] top-1/3 -left-32 opacity-15" />
        <div className="blur-shape blur-shape-secondary w-[500px] h-[500px] bottom-0 right-1/4 opacity-10" />
      </div>

      {/* Hero Section */}
      <section className="relative py-16 md:py-24">
        <div className="max-w-4xl mx-auto text-center animate-fade-in">
          {/* Chip/Badge */}
          <div className="inline-flex items-center gap-2 h-8 px-4 rounded-full bg-md-secondary-container text-md-on-secondary-container text-sm font-medium mb-6">
            <div className="w-2 h-2 rounded-full bg-md-primary" />
            Powered by Smart Contracts
          </div>

          {/* Headline */}
          <h1 className="text-4xl md:text-6xl font-medium text-md-on-background mb-6 tracking-tight">
            Trustless Savings Circles,{" "}
            <span className="text-md-primary">Reimagined</span>
          </h1>

          {/* Subheadline */}
          <p className="text-lg md:text-xl text-md-on-surface-variant max-w-2xl mx-auto mb-10 leading-relaxed">
            Join rotating savings groups powered by Ethereum. Build credit, save together,
            and earn rewards through auctions.
          </p>

          {/* CTA Buttons - Pill shaped */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/browse">
              <button className="h-14 px-8 rounded-full bg-md-primary text-md-on-primary text-lg font-medium
                               hover:bg-md-primary/90 hover:shadow-lg active:scale-95
                               transition-all duration-300 ease-[cubic-bezier(0.2,0,0,1)]">
                Browse Circles
              </button>
            </Link>
            <Link href="/create">
              <button className="h-14 px-8 rounded-full bg-md-tertiary-container text-md-on-tertiary-container text-lg font-medium
                               hover:bg-md-tertiary-container/80 hover:shadow-md active:scale-95
                               transition-all duration-300 ease-[cubic-bezier(0.2,0,0,1)]">
                Create Circle
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="relative py-12">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Stat Card 1 */}
            <div className="card-elevated p-8 text-center animate-fade-in delay-100 hover:scale-[1.02] transition-transform duration-300">
              <div className="w-14 h-14 rounded-2xl bg-md-primary-container flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-md-on-primary-container" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-4xl font-medium text-md-on-surface mb-2">
                <AnimatedCounter end={125000} prefix="$" />
              </p>
              <p className="text-md-on-surface-variant">Total Value Locked</p>
            </div>

            {/* Stat Card 2 */}
            <div className="card-elevated p-8 text-center animate-fade-in delay-200 hover:scale-[1.02] transition-transform duration-300">
              <div className="w-14 h-14 rounded-2xl bg-md-tertiary-container flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-md-on-tertiary-container" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              </div>
              <p className="text-4xl font-medium text-md-on-surface mb-2">
                <AnimatedCounter end={activeRoscas || 12} />
              </p>
              <p className="text-md-on-surface-variant">Active Circles</p>
            </div>

            {/* Stat Card 3 */}
            <div className="card-elevated p-8 text-center animate-fade-in delay-300 hover:scale-[1.02] transition-transform duration-300">
              <div className="w-14 h-14 rounded-2xl bg-md-secondary-container flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-md-on-secondary-container" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="text-4xl font-medium text-md-on-surface mb-2">
                <AnimatedCounter end={99} suffix="%" />
              </p>
              <p className="text-md-on-surface-variant">Completion Rate</p>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="relative py-20">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-medium text-md-on-background mb-4">
              How It Works
            </h2>
            <p className="text-lg text-md-on-surface-variant max-w-2xl mx-auto">
              Join a savings circle in four simple steps
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              {
                step: 1,
                title: "Join",
                description: "Find a circle that fits your budget and stake collateral.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                ),
              },
              {
                step: 2,
                title: "Contribute",
                description: "Make regular MNEE contributions to the shared pot.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                ),
              },
              {
                step: 3,
                title: "Bid",
                description: "Auction for early payout or wait for bonus rewards.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                ),
              },
              {
                step: 4,
                title: "Earn",
                description: "Build on-chain credit and earn surplus from auctions.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
                ),
              },
            ].map((item, index) => (
              <div
                key={item.step}
                className="relative text-center group animate-fade-in"
                style={{ animationDelay: `${(index + 1) * 100}ms` }}
              >
                {/* Step number badge */}
                <div className="relative inline-block mb-6">
                  <div className="w-16 h-16 rounded-2xl bg-md-primary flex items-center justify-center shadow-sm
                                group-hover:shadow-lg group-hover:scale-105 transition-all duration-300">
                    <svg className="w-8 h-8 text-md-on-primary" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      {item.icon}
                    </svg>
                  </div>
                  {/* Step number */}
                  <div className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-md-tertiary text-md-on-tertiary
                                text-sm font-bold flex items-center justify-center shadow-sm">
                    {item.step}
                  </div>
                  {/* Glow on hover */}
                  <div className="absolute inset-0 rounded-2xl bg-md-primary/30 blur-xl opacity-0 group-hover:opacity-50 transition-opacity duration-300" />
                </div>

                <h3 className="text-xl font-medium text-md-on-surface mb-2">{item.title}</h3>
                <p className="text-md-on-surface-variant text-sm leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative py-20 bg-md-surface-container-low rounded-[48px] mx-4">
        <div className="max-w-5xl mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-medium text-md-on-background mb-4">
              Why ROSCA Protocol?
            </h2>
            <p className="text-lg text-md-on-surface-variant max-w-2xl mx-auto">
              Traditional savings circles, supercharged with blockchain
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                title: "Auction-Based Payouts",
                description: "Need money urgently? Bid lower to get it first. Patient savers earn surplus from others' bids.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                ),
                color: "tertiary",
              },
              {
                title: "On-Chain Credit Score",
                description: "Build reputation by completing ROSCAs. Higher score means lower collateral requirements.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                ),
                color: "primary",
              },
              {
                title: "Collateral Protection",
                description: "Smart contracts ensure missed payments are covered. No risk to other members in the circle.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                ),
                color: "secondary",
              },
              {
                title: "MNEE Stablecoin",
                description: "All transactions use USD-backed MNEE. Real value, no volatility, programmable money.",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                ),
                color: "primary",
              },
            ].map((feature, index) => (
              <div
                key={feature.title}
                className="card-elevated p-8 group hover:shadow-lg hover:scale-[1.02] transition-all duration-300 animate-fade-in"
                style={{ animationDelay: `${(index + 1) * 100}ms` }}
              >
                <div className="flex gap-5">
                  <div className={`w-14 h-14 rounded-2xl flex-shrink-0 flex items-center justify-center
                    ${feature.color === "tertiary" ? "bg-md-tertiary-container" :
                      feature.color === "secondary" ? "bg-md-secondary-container" : "bg-md-primary-container"}`}>
                    <svg
                      className={`w-7 h-7 ${feature.color === "tertiary" ? "text-md-on-tertiary-container" :
                        feature.color === "secondary" ? "text-md-on-secondary-container" : "text-md-on-primary-container"}`}
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      {feature.icon}
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-xl font-medium text-md-on-surface mb-2">{feature.title}</h3>
                    <p className="text-md-on-surface-variant leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="relative py-24">
        {/* Background glow */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="blur-shape blur-shape-primary w-[500px] h-[300px] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-15" />
        </div>

        <div className="max-w-3xl mx-auto text-center relative">
          <h2 className="text-3xl md:text-4xl font-medium text-md-on-background mb-6">
            Ready to Start Saving?
          </h2>
          <p className="text-lg text-md-on-surface-variant mb-10">
            Join thousands of savers building wealth together with trustless savings circles.
          </p>
          <Link href="/browse">
            <button className="h-14 px-10 rounded-full bg-md-primary text-md-on-primary text-lg font-medium
                             hover:bg-md-primary/90 hover:shadow-xl active:scale-95
                             transition-all duration-300 ease-[cubic-bezier(0.2,0,0,1)]">
              Get Started Now
            </button>
          </Link>
        </div>
      </section>
    </div>
  );
}
