const STORAGE_KEY = "rosca-archived-circles";

/**
 * Get all archived circle addresses from localStorage
 */
export function getArchivedCircles(): string[] {
  if (typeof window === "undefined") return [];

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return JSON.parse(stored);
  } catch {
    return [];
  }
}

/**
 * Archive a circle (add to localStorage)
 */
export function archiveCircle(address: string): void {
  if (typeof window === "undefined") return;

  const archived = getArchivedCircles();
  const normalized = address.toLowerCase();

  if (!archived.includes(normalized)) {
    archived.push(normalized);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(archived));
  }
}

/**
 * Unarchive a circle (remove from localStorage)
 */
export function unarchiveCircle(address: string): void {
  if (typeof window === "undefined") return;

  const archived = getArchivedCircles();
  const normalized = address.toLowerCase();
  const filtered = archived.filter((a) => a !== normalized);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
}

/**
 * Check if a circle is archived
 */
export function isArchived(address: string): boolean {
  const archived = getArchivedCircles();
  return archived.includes(address.toLowerCase());
}

/**
 * Toggle archive status of a circle
 */
export function toggleArchive(address: string): boolean {
  if (isArchived(address)) {
    unarchiveCircle(address);
    return false;
  } else {
    archiveCircle(address);
    return true;
  }
}
