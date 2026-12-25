const STORAGE_KEY = "bluff_recent_rooms";
const MAX_RECENT = 10;

export interface RecentRoomEntry {
  code: string;
  visitedAt: number;
}

export function saveRecentRoom(roomCode: string): void {
  if (typeof window === "undefined") return;
  const code = roomCode.trim().toUpperCase();
  if (!code) return;
  try {
    const existing = getRecentRooms().filter((r) => r.code !== code);
    const updated = [{ code, visitedAt: Date.now() }, ...existing].slice(
      0,
      MAX_RECENT
    );
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export function getRecentRooms(): RecentRoomEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentRoomEntry =>
        item && typeof item.code === "string" && typeof item.visitedAt === "number"
    );
  } catch {
    return [];
  }
}
