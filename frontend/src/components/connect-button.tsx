"use client";

import { useAccount, useConnect, useDisconnect } from "wagmi";
import { shortenAddress } from "@/lib/utils";
import { useState, useEffect } from "react";

export function ConnectButton() {
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const { disconnect } = useDisconnect();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <button
        disabled
        className="h-10 px-6 rounded-full bg-md-surface-container-high text-md-on-surface-variant text-sm font-medium"
      >
        Connect
      </button>
    );
  }

  if (isConnected && address) {
    return (
      <div className="flex items-center gap-2">
        {/* Address chip */}
        <div className="hidden sm:flex items-center gap-2 h-10 px-4 rounded-full bg-md-secondary-container">
          <div className="w-2 h-2 rounded-full bg-md-primary animate-pulse" />
          <span className="text-sm font-medium text-md-on-secondary-container font-mono">
            {shortenAddress(address)}
          </span>
        </div>

        {/* Disconnect button - outlined style */}
        <button
          onClick={() => disconnect()}
          className="h-10 px-4 rounded-full border border-md-outline text-md-error text-sm font-medium
                     hover:bg-md-error/8 active:scale-95
                     transition-all duration-200"
        >
          <span className="hidden sm:inline">Disconnect</span>
          <svg className="w-5 h-5 sm:hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
        </button>
      </div>
    );
  }

  const connector = connectors[0];

  return (
    <button
      onClick={() => connector && connect({ connector })}
      disabled={isPending || !connector}
      className="h-10 px-6 rounded-full bg-md-primary text-md-on-primary text-sm font-medium
                 hover:bg-md-primary/90 hover:shadow-md active:scale-95
                 disabled:opacity-50 disabled:cursor-not-allowed
                 transition-all duration-300"
      style={{ transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)" }}
    >
      {isPending ? (
        <span className="flex items-center gap-2">
          <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
            />
          </svg>
          Connecting...
        </span>
      ) : (
        "Connect Wallet"
      )}
    </button>
  );
}
