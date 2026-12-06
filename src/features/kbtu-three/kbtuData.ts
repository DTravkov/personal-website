export type KbtuVariantName = "K80" | "K120" | "K160";

export type KbtuVariant = {
  cols: number;
  rows: number;
  cell_w: number;
  cell_h: number;
  levels: string[];
  depth: string[];
};

export type KbtuAsciiData = {
  ramp: string;
  levelAlphabet: string;
  variants: Record<KbtuVariantName, KbtuVariant>;
};

/** The grid data is a separate chunk, fetched when the building first needs it. */
export function loadKbtuData(): Promise<KbtuAsciiData> {
  return import("./kbtuDataset").then((module) => module.kbtuDataset);
}
