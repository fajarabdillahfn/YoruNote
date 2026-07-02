declare module "kuroshiro" {
  type KuroshiroOptions = {
    to?: "hiragana" | "katakana" | "romaji";
    mode?: "normal" | "spaced" | "okurigana" | "furigana";
    romajiSystem?: "hepburn" | "passport" | "nippon";
    delimiter_start?: string;
    delimiter_end?: string;
    use_internal?: boolean;
  };

  export default class Kuroshiro {
    init(analyzer: unknown): Promise<void>;
    convert(text: string, options?: KuroshiroOptions): Promise<string>;
  }
}

declare module "kuroshiro-analyzer-kuromoji" {
  export default class KuromojiAnalyzer {
    constructor(options?: Record<string, unknown>);
  }
}