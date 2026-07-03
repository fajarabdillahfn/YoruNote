const MAX_IDS_PER_REQUEST = 50;

export function parseIds(input: string | null | undefined): string[] {
  if (!input) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(",")) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= MAX_IDS_PER_REQUEST) break;
  }
  return out;
}

export function isTrackId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length < 64;
}