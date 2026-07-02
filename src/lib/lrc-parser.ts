export type LrcLine = {
  timeMs: number;
  text: string;
};

const TIMESTAMP_PATTERN = /\[(\d{1,2}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;

export function parseLrc(input: string): LrcLine[] {
  if (!input) {
    return [];
  }

  const lines: LrcLine[] = [];

  for (const rawLine of input.split("\n")) {
    TIMESTAMP_PATTERN.lastIndex = 0;
    const matches = [...rawLine.matchAll(TIMESTAMP_PATTERN)];

    if (matches.length === 0) {
      continue;
    }

    const text = rawLine.replace(TIMESTAMP_PATTERN, "").trim();
    if (!text) {
      continue;
    }

    for (const match of matches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      const fractionRaw = match[3] ?? "0";
      const fraction = Number(fractionRaw.padEnd(3, "0").slice(0, 3));
      const timeMs = minutes * 60_000 + seconds * 1000 + fraction;
      lines.push({ timeMs, text });
    }
  }

  return lines;
}