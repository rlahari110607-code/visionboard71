// Shared user-facing error message formatter (no authentication required).
export function getFriendlyErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (!error) return fallback;
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.toLowerCase().includes('quota') || raw.toLowerCase().includes('storage')) {
    return 'Browser storage is almost full. Export a backup in Settings and remove unused images or boards.';
  }
  return raw.length > 180 ? fallback : raw;
}
