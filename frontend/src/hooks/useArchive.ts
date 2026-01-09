"use client";

import { useState, useEffect, useCallback } from "react";
import {
  getArchivedCircles,
  archiveCircle as archiveCircleFn,
  unarchiveCircle as unarchiveCircleFn,
  isArchived as isArchivedFn,
} from "@/lib/archive";

/**
 * Hook for managing archived circles
 */
export function useArchive() {
  const [archivedAddresses, setArchivedAddresses] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  // Load archived circles on mount
  useEffect(() => {
    setMounted(true);
    setArchivedAddresses(getArchivedCircles());
  }, []);

  // Archive a circle
  const archiveCircle = useCallback((address: string) => {
    archiveCircleFn(address);
    setArchivedAddresses(getArchivedCircles());
  }, []);

  // Unarchive a circle
  const unarchiveCircle = useCallback((address: string) => {
    unarchiveCircleFn(address);
    setArchivedAddresses(getArchivedCircles());
  }, []);

  // Check if a circle is archived
  const isArchived = useCallback(
    (address: string) => {
      if (!mounted) return false;
      return isArchivedFn(address);
    },
    [mounted]
  );

  // Toggle archive status
  const toggleArchive = useCallback((address: string) => {
    if (isArchivedFn(address)) {
      unarchiveCircleFn(address);
    } else {
      archiveCircleFn(address);
    }
    setArchivedAddresses(getArchivedCircles());
  }, []);

  // Filter function to exclude archived circles
  const filterArchived = useCallback(
    <T extends { address?: string }>(items: T[], addressKey: keyof T = "address" as keyof T) => {
      if (!mounted) return items;
      return items.filter((item) => {
        const addr = item[addressKey];
        if (typeof addr !== "string") return true;
        return !isArchivedFn(addr);
      });
    },
    [mounted]
  );

  return {
    archivedAddresses,
    archiveCircle,
    unarchiveCircle,
    isArchived,
    toggleArchive,
    filterArchived,
    mounted,
  };
}
