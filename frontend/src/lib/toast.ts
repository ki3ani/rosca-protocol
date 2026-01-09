import { toast as sonnerToast } from "sonner";

const ETHERSCAN_BASE = "https://sepolia.etherscan.io";

/**
 * Parse common Web3 errors into user-friendly messages
 */
function parseError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  // User rejected transaction
  if (message.includes("User rejected") || message.includes("user rejected")) {
    return "Transaction cancelled";
  }

  // Insufficient funds
  if (message.includes("insufficient funds")) {
    return "Insufficient funds for gas";
  }

  // Contract revert with reason
  if (message.includes("execution reverted")) {
    const match = message.match(/reason="([^"]+)"/);
    if (match) return match[1];
    return "Transaction failed";
  }

  // Network issues
  if (message.includes("network") || message.includes("timeout")) {
    return "Network error. Please try again";
  }

  // Default: truncate long messages
  if (message.length > 100) {
    return message.slice(0, 100) + "...";
  }

  return message;
}

/**
 * Toast notification utilities for ROSCA Protocol
 */
export const toast = {
  /**
   * Show a loading toast
   */
  loading: (message: string) => {
    return sonnerToast.loading(message);
  },

  /**
   * Show a success toast
   */
  success: (message: string) => {
    return sonnerToast.success(message);
  },

  /**
   * Show an error toast
   */
  error: (message: string) => {
    return sonnerToast.error(message);
  },

  /**
   * Show an info toast
   */
  info: (message: string) => {
    return sonnerToast.info(message);
  },

  /**
   * Dismiss a specific toast or all toasts
   */
  dismiss: (id?: string | number) => {
    sonnerToast.dismiss(id);
  },

  /**
   * Show transaction pending toast with Etherscan link
   */
  txPending: (hash?: string) => {
    const id = sonnerToast.loading("Transaction pending...", {
      description: hash ? (
        `View on Etherscan`
      ) : undefined,
      action: hash ? {
        label: "View",
        onClick: () => window.open(`${ETHERSCAN_BASE}/tx/${hash}`, "_blank"),
      } : undefined,
    });
    return id;
  },

  /**
   * Show transaction success toast with Etherscan link
   */
  txSuccess: (hash?: string, message?: string) => {
    return sonnerToast.success(message || "Transaction confirmed!", {
      description: hash ? "View on Etherscan" : undefined,
      action: hash ? {
        label: "View",
        onClick: () => window.open(`${ETHERSCAN_BASE}/tx/${hash}`, "_blank"),
      } : undefined,
    });
  },

  /**
   * Show transaction error toast with parsed message
   */
  txError: (error: unknown) => {
    const message = parseError(error);
    return sonnerToast.error("Transaction failed", {
      description: message,
    });
  },

  /**
   * Promise-based toast for async operations
   * Automatically shows loading -> success/error
   */
  promise: <T>(
    promise: Promise<T>,
    messages: {
      loading: string;
      success: string | ((data: T) => string);
      error: string | ((error: unknown) => string);
    }
  ) => {
    return sonnerToast.promise(promise, {
      loading: messages.loading,
      success: (data) =>
        typeof messages.success === "function"
          ? messages.success(data)
          : messages.success,
      error: (err) =>
        typeof messages.error === "function"
          ? messages.error(err)
          : messages.error,
    });
  },
};
