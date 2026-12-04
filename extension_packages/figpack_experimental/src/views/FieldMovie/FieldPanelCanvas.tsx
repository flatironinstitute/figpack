import React, { useEffect, useMemo, useRef } from "react";
import { fmtTick, logTicks, niceTicks } from "../common/axisTicks";
import { FieldPanelMeta, PointSetData } from "./fieldMovieTypes";

type Props = {
  panel: FieldPanelMeta;
  frameData: Uint8Array | Uint16Array | null;
  stale: boolean; // frameData is from another frame while the current one loads
  nx: number;
  ny: number;
  extent: [number, number, number, number];
  periodic: boolean;
  quantMax: number;
  frames: number[];
  timeIndex: number;
  pointSets: PointSetData[];
  hover: { x: number; y: number } | null;
  onHover: (p: { x: number; y: number } | null) => void;
  width: number;
  height: number;
};

const TITLE_H = 22;
const PAD = 6;
const COLORBAR_W = 74;
const BAR_W = 12;

// first frame index at or after time t
const lowerBound = (frames: number[], t: number) => {
  let lo = 0,
    hi = frames.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid] < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
};

const FieldPanelCanvas: React.FC<Props> = ({
  panel,
  frameData,
  stale,
  nx,
  ny,
  extent,
  periodic,
  quantMax,
  frames,
  timeIndex,
  pointSets,
  hover,
  onHover,
  width,
  height,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [x0, x1, y0, y1] = extent;

  // image rectangle, keeping the aspect ratio of the extent
  const rect = useMemo(() => {
    const availW = Math.max(10, width - COLORBAR_W - 2 * PAD);
    const availH = Math.max(10, height - TITLE_H - PAD);
    const aspect = (x1 - x0) / (y1 - y0);
    let w = availW,
      h = availW / aspect;
    if (h > availH) {
      h = availH;
      w = availH * aspect;
    }
    return {
      x: PAD + Math.floor((availW - w) / 2),
      y: TITLE_H,
      w: Math.floor(w),
      h: Math.floor(h),
    };
  }, [width, height, x0, x1, y0, y1]);

  // the frame as an image at its own resolution (row 0 of the data at the bottom)
  const image = useMemo(() => {
    if (!frameData) return null;
    const c = document.createElement("canvas");
    c.width = nx;
    c.height = ny;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const img = ctx.createImageData(nx, ny);
    const lut = panel.lut;
    const px = img.data;
    for (let r = 0; r < ny; r++) {
      const src = (ny - 1 - r) * nx;
      const dst = r * nx * 4;
      for (let col = 0; col < nx; col++) {
        const q = frameData[src + col];
        const o = dst + col * 4;
        if (q > quantMax) {
          px[o + 3] = 0;
          continue;
        }
        const li = Math.round((q / quantMax) * 255) * 3;
        px[o] = lut[li];
        px[o + 1] = lut[li + 1];
        px[o + 2] = lut[li + 2];
        px[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }, [frameData, nx, ny, panel.lut, quantMax]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const { x: rx, y: ry, w: rw, h: rh } = rect;
    const toPx = (x: number) => rx + ((x - x0) / (x1 - x0)) * rw;
    const toPy = (y: number) => ry + (1 - (y - y0) / (y1 - y0)) * rh;

    // title
    ctx.fillStyle = "#222";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(panel.title, rx + rw / 2, TITLE_H / 2);

    // field
    ctx.fillStyle = "#f2f2f2";
    ctx.fillRect(rx, ry, rw, rh);
    if (image) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, rx, ry, rw, rh);
    } else {
      ctx.fillStyle = "#888";
      ctx.font = "12px sans-serif";
      ctx.fillText("loading...", rx + rw / 2, ry + rh / 2);
    }
    if (stale) {
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.fillRect(rx, ry, rw, rh);
    }
    ctx.strokeStyle = "#999";
    ctx.lineWidth = 1;
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

    // points and their tails
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    const nf = frames.length;
    const halfW = (x1 - x0) / 2;
    const halfH = (y1 - y0) / 2;
    for (const ps of pointSets) {
      const pos = ps.positions;
      const startIdx =
        ps.tailLength > 0
          ? lowerBound(frames, frames[timeIndex] - ps.tailLength)
          : timeIndex;
      const traceTail = (i: number) => {
        let pen = false;
        let px = NaN,
          py = NaN;
        for (let f = startIdx; f <= timeIndex; f++) {
          const o = (i * nf + f) * 2;
          const x = pos[o],
            y = pos[o + 1];
          if (!isFinite(x) || !isFinite(y)) {
            pen = false;
            continue;
          }
          const jump =
            periodic &&
            pen &&
            (Math.abs(x - px) > halfW || Math.abs(y - py) > halfH);
          if (pen && !jump) ctx.lineTo(toPx(x), toPy(y));
          else ctx.moveTo(toPx(x), toPy(y));
          pen = true;
          px = x;
          py = y;
        }
      };
      const dot = (i: number) => {
        const o = (i * nf + timeIndex) * 2;
        const x = pos[o],
          y = pos[o + 1];
        if (!isFinite(x) || !isFinite(y)) return;
        ctx.moveTo(toPx(x) + ps.radius, toPy(y));
        ctx.arc(toPx(x), toPy(y), ps.radius, 0, 2 * Math.PI);
      };
      ctx.lineJoin = "round";
      ctx.lineWidth = 1.4;
      if (ps.itemColors) {
        for (let i = 0; i < ps.numItems; i++) {
          ctx.strokeStyle = ps.itemColors[i];
          ctx.fillStyle = ps.itemColors[i];
          if (startIdx < timeIndex) {
            ctx.globalAlpha = 0.7;
            ctx.beginPath();
            traceTail(i);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.beginPath();
          dot(i);
          ctx.fill();
        }
      } else {
        ctx.strokeStyle = ps.color;
        ctx.fillStyle = ps.color;
        if (startIdx < timeIndex) {
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          for (let i = 0; i < ps.numItems; i++) traceTail(i);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.beginPath();
        for (let i = 0; i < ps.numItems; i++) dot(i);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // crosshair, in every panel at the same data point
    if (hover) {
      const hx = toPx(hover.x),
        hy = toPy(hover.y);
      for (const [color, lw] of [
        ["rgba(255,255,255,0.8)", 3],
        ["rgba(0,0,0,0.75)", 1],
      ] as [string, number][]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(rx, hy);
        ctx.lineTo(rx + rw, hy);
        ctx.moveTo(hx, ry);
        ctx.lineTo(hx, ry + rh);
        ctx.stroke();
      }
    }
    ctx.restore();

    // colorbar
    const bx = rx + rw + 10;
    const by = ry;
    const bh = rh;
    const lut = panel.lut;
    for (let k = 0; k < bh; k++) {
      const li = Math.round((1 - k / Math.max(1, bh - 1)) * 255) * 3;
      ctx.fillStyle = `rgb(${lut[li]},${lut[li + 1]},${lut[li + 2]})`;
      ctx.fillRect(bx, by + k, BAR_W, 1.5);
    }
    ctx.strokeStyle = "#999";
    ctx.lineWidth = 1;
    ctx.strokeRect(bx + 0.5, by + 0.5, BAR_W - 1, bh - 1);
    const [lo, hi] = panel.range;
    const ticks =
      panel.scale === "log"
        ? logTicks(lo, hi, Math.max(2, Math.floor(bh / 30))).map((v) => ({
            pos: Math.log10(v),
            v,
          }))
        : niceTicks(lo, hi, Math.max(2, Math.floor(bh / 30))).map((v) => ({
            pos: v,
            v,
          }));
    ctx.fillStyle = "#444";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const t of ticks) {
      const ty = by + (1 - (t.pos - lo) / (hi - lo)) * bh;
      if (ty < by - 0.5 || ty > by + bh + 0.5) continue;
      ctx.beginPath();
      ctx.moveTo(bx + BAR_W, ty);
      ctx.lineTo(bx + BAR_W + 3, ty);
      ctx.stroke();
      ctx.fillText(fmtTick(t.v), bx + BAR_W + 5, ty);
    }
    if (panel.colorbarLabel) {
      ctx.save();
      ctx.translate(Math.min(width - 6, bx + COLORBAR_W - 8), by + bh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "center";
      ctx.font = "11px sans-serif";
      ctx.fillText(panel.colorbarLabel, 0, 0);
      ctx.restore();
    }
  }, [
    rect,
    image,
    stale,
    panel,
    width,
    height,
    x0,
    x1,
    y0,
    y1,
    frames,
    timeIndex,
    pointSets,
    periodic,
    hover,
  ]);

  const handleMove = (e: React.MouseEvent) => {
    const r = (e.target as HTMLElement).getBoundingClientRect();
    const mx = e.clientX - r.left,
      my = e.clientY - r.top;
    const fx = (mx - rect.x) / rect.w,
      fy = (my - rect.y) / rect.h;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) {
      onHover(null);
      return;
    }
    onHover({ x: x0 + fx * (x1 - x0), y: y0 + (1 - fy) * (y1 - y0) });
  };

  return (
    <canvas
      ref={canvasRef}
      style={{
        width,
        height,
        display: "block",
        cursor: hover ? "crosshair" : "default",
      }}
      onMouseMove={handleMove}
      onMouseLeave={() => onHover(null)}
    />
  );
};

export default FieldPanelCanvas;
