import { toast as sonnerToast } from "sonner";

const ETHERSCAN_BASE = "https://sepolia.etherscan.io";

/**
 * Check if error is a user rejection
 */
function isUserRejection(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: number })?.code;
  
  // MetaMask/wallet rejection codes and messages
  if (code === 4001) return true;
  if (code === 4100) return true; // Unauthorized
  if (message.includes("User rejected") || message.includes("user rejected")) return true;
  if (message.includes("User denied") || message.includes("user denied")) return true;
  if (message.includes("User cancelled") || message.includes("user cancelled")) return true;
  if (message.includes("rejected the request")) return true;
  if (message.includes("ACTION_REJECTED")) return true;
  
  return false;
}

/**
 * Parse common Web3 errors into user-friendly messages
 */
function parseError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);

  // User rejected transaction
  if (isUserRejection(error)) {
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
   * Handles user rejection gracefully
   */
  txError: (error: unknown, toastId?: string | number) => {
    // Always dismiss any pending toast first
    if (toastId) {
      sonnerToast.dismiss(toastId);
    }
    
    // If user rejected, show a neutral message (not error style)
    if (isUserRejection(error)) {
      return sonnerToast.info("Transaction cancelled", {
        description: "You rejected the transaction in your wallet",
      });
    }
    
    const message = parseError(error);
    return sonnerToast.error("Transaction failed", {
      description: message,
    });
  },

  /**
   * Show transaction cancelled toast (for user rejections)
   */
  txCancelled: (toastId?: string | number) => {
    if (toastId) {
      sonnerToast.dismiss(toastId);
    }
    return sonnerToast.info("Transaction cancelled", {
      description: "You rejected the transaction in your wallet",
    });
  },

  /**
   * Check if an error is a user rejection
   */
  isUserRejection,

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
