import Kuroshiro from "kuroshiro";
import KuromojiAnalyzer from "kuroshiro-analyzer-kuromoji";

let instance: Kuroshiro | null = null;
let initializing: Promise<Kuroshiro> | null = null;

async function getKuroshiro(): Promise<Kuroshiro> {
  if (instance) {
    return instance;
  }
  if (!initializing) {
    const kuroshiro = new Kuroshiro();
    initializing = kuroshiro.init(new KuromojiAnalyzer()).then(() => {
      instance = kuroshiro;
      return kuroshiro;
    });
  }
  return initializing;
}

export async function toRomajiLine(line: string): Promise<string> {
  if (!line.trim()) {
    return "";
  }
  const ks = await getKuroshiro();
  return ks.convert(line, {
    to: "romaji",
    mode: "normal",
    romajiSystem: "hepburn",
  });
}

export async function toRomajiLines(lines: string[]): Promise<string[]> {
  return Promise.all(lines.map(toRomajiLine));
}