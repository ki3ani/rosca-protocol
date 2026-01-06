import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function shortenAddress(address: string, chars = 4): string {
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

export function formatMNEE(amount: bigint, decimals = 6): string {
  const value = Number(amount) / 10 ** decimals;
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseMNEE(amount: string, decimals = 6): bigint {
  const value = parseFloat(amount) * 10 ** decimals;
  return BigInt(Math.floor(value));
}
