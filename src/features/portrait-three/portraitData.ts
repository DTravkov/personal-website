export type PortraitVariantName = "A100" | "A130";

export type PortraitVariant = {
  cols: number;
  rows: number;
  cell_w: number;
  cell_h: number;
  levels: string[];
  edges: string[];
  depth?: string[];
  edge_thr?: number;
  floor?: number;
};

export type PortraitAsciiData = {
  ramp: string;
  edgeGlyphs: string;
  levelAlphabet: string;
  variants: Record<PortraitVariantName, PortraitVariant>;
};

/** The grid data is a separate chunk, fetched when the portrait first needs it. */
export function loadPortraitData(): Promise<PortraitAsciiData> {
  return import("./portraitDataset").then((module) => module.portraitDataset);
}
