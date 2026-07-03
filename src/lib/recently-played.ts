export type RecentlyPlayedItem = {
  track: import("./spotify").SpotifyTrack;
  playedAt: string;
};

export type RecentlyPlayedResponse =
  | { found: true; items: RecentlyPlayedItem[] }
  | { found: false; premiumRequired: true }
  | { found: false; message: string };

export function formatPlayedAt(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) {
    return "";
  }
  const diffMs = now.getTime() - then;
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}