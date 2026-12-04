import React, { useEffect, useMemo, useState } from "react";
import { ZarrGroup } from "../../figpack-interface";
import FieldMovieView from "./FieldMovieView";
import {
  FieldMovieData,
  FieldPanelMeta,
  FrameLoader,
  PointSetData,
  TraceData,
} from "./fieldMovieTypes";

type Props = {
  zarrGroup: ZarrGroup;
  width: number;
  height: number;
};

type PanelAttr = {
  dataset: string;
  lut: string;
  title: string;
  scale: "linear" | "log";
  range: [number, number];
  colorbar_label: string;
};

type PointSetAttr = {
  dataset: string;
  panels: number[];
  num_items: number;
  color: string;
  item_colors?: string[];
  radius: number;
  tail_length: number;
  name: string;
};

type TraceAttr = {
  dataset: string;
  label: string;
  color: string;
  dashed: boolean;
};

// Frames take ny * nx * (1 or 2) bytes each; keep about this many bytes of them
const CACHE_BYTES = 192 * 1024 * 1024;

const makeFrameLoader = (
  zarrGroup: ZarrGroup,
  ny: number,
  nx: number,
): FrameLoader => {
  const cache = new Map<string, Uint8Array | Uint16Array>(); // insertion order = LRU order
  const pending = new Map<string, Promise<Uint8Array | Uint16Array>>();
  let bytes = 0;
  const key = (dataset: string, frame: number) => `${dataset}:${frame}`;
  const get = (dataset: string, frame: number) => {
    const k = key(dataset, frame);
    const v = cache.get(k);
    if (v) {
      cache.delete(k);
      cache.set(k, v);
    }
    return v;
  };
  const load = (dataset: string, frame: number) => {
    const k = key(dataset, frame);
    const hit = get(dataset, frame);
    if (hit) return Promise.resolve(hit);
    const p = pending.get(k);
    if (p) return p;
    const promise = (async () => {
      const d = await zarrGroup.getDatasetData(dataset, {
        slice: [
          [frame, frame + 1],
          [0, ny],
          [0, nx],
        ],
      });
      if (!d) throw new Error(`Missing dataset: ${dataset}`);
      const arr =
        d instanceof Uint8Array || d instanceof Uint16Array
          ? d
          : Uint16Array.from(d as ArrayLike<number>);
      cache.set(k, arr);
      bytes += arr.byteLength;
      for (const [kk, vv] of cache) {
        if (bytes <= CACHE_BYTES) break;
        cache.delete(kk);
        bytes -= vv.byteLength;
      }
      return arr;
    })();
    pending.set(k, promise);
    promise.finally(() => pending.delete(k));
    return promise;
  };
  return { get, load };
};

const FPFieldMovie: React.FC<Props> = ({ zarrGroup, width, height }) => {
  const [data, setData] = useState<FieldMovieData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let canceled = false;
    const load = async () => {
      try {
        const a = zarrGroup.attrs;
        const getData = async (name: string) => {
          const d = await zarrGroup.getDatasetData(name, {});
          if (!d) throw new Error(`Missing dataset: ${name}`);
          return d as ArrayLike<number>;
        };
        const frames = Array.from(await getData("frames"));
        const panels: FieldPanelMeta[] = [];
        for (const p of a["panels"] as PanelAttr[]) {
          const lut = await getData(p.lut);
          panels.push({
            dataset: p.dataset,
            title: p.title,
            scale: p.scale,
            range: p.range,
            colorbarLabel: p.colorbar_label || "",
            lut: Uint8Array.from(lut),
          });
        }
        const pointSets: PointSetData[] = [];
        for (const ps of (a["point_sets"] || []) as PointSetAttr[]) {
          const d = await getData(ps.dataset);
          pointSets.push({
            panels: ps.panels,
            numItems: ps.num_items,
            color: ps.color,
            itemColors: ps.item_colors,
            radius: ps.radius,
            tailLength: ps.tail_length,
            name: ps.name,
            positions: d instanceof Float32Array ? d : Float32Array.from(d),
          });
        }
        const traces: TraceData[] = [];
        for (const tr of (a["traces"] || []) as TraceAttr[]) {
          const d = await getData(tr.dataset);
          traces.push({
            label: tr.label,
            color: tr.color,
            dashed: tr.dashed,
            xy: d instanceof Float32Array ? d : Float32Array.from(d),
          });
        }
        if (canceled) return;
        setData({
          frames,
          frameLabel: a["frame_label"] || "",
          nx: a["nx"],
          ny: a["ny"],
          extent: a["extent"],
          periodic: !!a["periodic"],
          numColumns: a["num_columns"] || panels.length,
          initialFrame: a["initial_frame"] || 0,
          fps: a["fps"] || 15,
          quantMax: a["quant_max"],
          panels,
          pointSets,
          traces,
          traceHeight: a["trace_height"] || 0,
          traceYLabel: a["trace_y_label"] || "",
          traceYScale: a["trace_y_scale"] === "log" ? "log" : "linear",
        });
      } catch (err) {
        if (!canceled)
          setError(err instanceof Error ? err.message : String(err));
      }
    };
    load();
    return () => {
      canceled = true;
    };
  }, [zarrGroup]);

  const loader = useMemo(
    () => (data ? makeFrameLoader(zarrGroup, data.ny, data.nx) : null),
    [zarrGroup, data],
  );

  if (error)
    return <div style={{ padding: 20, color: "red" }}>Error: {error}</div>;
  if (!data || !loader) return <div style={{ padding: 20 }}>Loading...</div>;
  return (
    <FieldMovieView data={data} loader={loader} width={width} height={height} />
  );
};

export default FPFieldMovie;
