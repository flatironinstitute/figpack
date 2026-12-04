export type FieldPanelMeta = {
  dataset: string;
  title: string;
  scale: "linear" | "log";
  // color range in transformed units (log10 of the value for a log scale)
  range: [number, number];
  colorbarLabel: string;
  // 256 x 3 RGB lookup table, flattened
  lut: Uint8Array;
};

export type PointSetData = {
  panels: number[];
  numItems: number;
  color: string;
  itemColors?: string[];
  radius: number;
  tailLength: number;
  name: string;
  // num_items x num_frames x 2, flattened in C order
  positions: Float32Array;
};

export type TraceData = {
  label: string;
  color: string;
  dashed: boolean;
  // (x, y) pairs, flattened
  xy: Float32Array;
};

export type FieldMovieData = {
  frames: number[];
  frameLabel: string;
  nx: number;
  ny: number;
  extent: [number, number, number, number];
  periodic: boolean;
  numColumns: number;
  initialFrame: number;
  fps: number;
  // largest quantization code of a value; quantMax + 1 marks NaN
  quantMax: number;
  panels: FieldPanelMeta[];
  pointSets: PointSetData[];
  traces: TraceData[];
  traceHeight: number;
  traceYLabel: string;
  traceYScale: "linear" | "log";
};

export type FrameLoader = {
  get: (dataset: string, frame: number) => Uint8Array | Uint16Array | undefined;
  load: (dataset: string, frame: number) => Promise<Uint8Array | Uint16Array>;
};

// The value of a quantized code, in data units
export const dequantize = (
  q: number,
  quantMax: number,
  panel: FieldPanelMeta,
) => {
  if (q > quantMax) return NaN;
  const [lo, hi] = panel.range;
  const v = lo + (q / quantMax) * (hi - lo);
  return panel.scale === "log" ? Math.pow(10, v) : v;
};
