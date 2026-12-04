import React, { useEffect, useMemo, useRef } from "react";
import { fmtTick, fmtValue, logTicks, niceTicks } from "../common/axisTicks";
import { TraceData } from "./fieldMovieTypes";

type Props = {
  traces: TraceData[];
  frames: number[];
  timeIndex: number;
  frameLabel: string;
  yLabel: string;
  yScale: "linear" | "log";
  width: number;
  height: number;
  onSeek: (index: number) => void;
};

const MARGIN = { left: 60, right: 16, top: 8, bottom: 30 };

// value of a trace at x, interpolated linearly (NaN outside it or across a gap)
const valueAt = (xy: Float32Array, x: number) => {
  const n = xy.length / 2;
  for (let k = 0; k + 1 < n; k++) {
    const xa = xy[2 * k],
      xb = xy[2 * k + 2];
    if ((xa <= x && x <= xb) || (xb <= x && x <= xa)) {
      const ya = xy[2 * k + 1],
        yb = xy[2 * k + 3];
      if (xb === xa) return ya;
      return ya + ((x - xa) / (xb - xa)) * (yb - ya);
    }
  }
  if (n === 1 && xy[0] === x) return xy[1];
  return NaN;
};

const TraceStrip: React.FC<Props> = ({
  traces,
  frames,
  timeIndex,
  frameLabel,
  yLabel,
  yScale,
  width,
  height,
  onSeek,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const plotW = Math.max(10, width - MARGIN.left - MARGIN.right);
  const plotH = Math.max(10, height - MARGIN.top - MARGIN.bottom);
  const ty = useMemo(
    () =>
      yScale === "log"
        ? (y: number) => (y > 0 ? Math.log10(y) : NaN)
        : (y: number) => y,
    [yScale],
  );

  const bounds = useMemo(() => {
    let xa = frames[0],
      xb = frames[frames.length - 1];
    if (!(xb > xa)) {
      xa -= 0.5;
      xb += 0.5;
    }
    let ya = Infinity,
      yb = -Infinity;
    for (const tr of traces) {
      for (let k = 0; k < tr.xy.length; k += 2) {
        const v = ty(tr.xy[k + 1]);
        if (!isFinite(v)) continue;
        if (v < ya) ya = v;
        if (v > yb) yb = v;
      }
    }
    if (!isFinite(ya)) {
      ya = 0;
      yb = 1;
    }
    const pad = (yb - ya) * 0.06 || 0.5;
    return { xa, xb, ya: ya - pad, yb: yb + pad };
  }, [frames, traces, ty]);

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
    const { xa, xb, ya, yb } = bounds;
    const px = (x: number) => MARGIN.left + ((x - xa) / (xb - xa)) * plotW;
    const py = (v: number) => MARGIN.top + (1 - (v - ya) / (yb - ya)) * plotH;

    ctx.strokeStyle = "#bbb";
    ctx.lineWidth = 1;
    ctx.strokeRect(MARGIN.left, MARGIN.top, plotW, plotH);
    ctx.fillStyle = "#444";
    ctx.font = "11px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (const v of niceTicks(xa, xb, Math.max(2, Math.floor(plotW / 80)))) {
      const x = px(v);
      ctx.beginPath();
      ctx.moveTo(x, MARGIN.top + plotH);
      ctx.lineTo(x, MARGIN.top + plotH + 4);
      ctx.stroke();
      ctx.fillText(fmtTick(v), x, MARGIN.top + plotH + 6);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    const yt =
      yScale === "log"
        ? logTicks(ya, yb, Math.max(2, Math.floor(plotH / 30))).map((v) => ({
            pos: Math.log10(v),
            v,
          }))
        : niceTicks(ya, yb, Math.max(2, Math.floor(plotH / 30))).map((v) => ({
            pos: v,
            v,
          }));
    for (const t of yt) {
      const y = py(t.pos);
      ctx.strokeStyle = "#eee";
      ctx.beginPath();
      ctx.moveTo(MARGIN.left + 1, y);
      ctx.lineTo(MARGIN.left + plotW - 1, y);
      ctx.stroke();
      ctx.fillText(fmtTick(t.v), MARGIN.left - 5, y);
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(frameLabel, MARGIN.left + plotW / 2, height - 1);
    if (yLabel) {
      ctx.save();
      ctx.translate(12, MARGIN.top + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textBaseline = "middle";
      ctx.fillText(yLabel, 0, 0);
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(MARGIN.left, MARGIN.top, plotW, plotH);
    ctx.clip();
    ctx.lineJoin = "round";
    for (const tr of traces) {
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 1.6;
      ctx.setLineDash(tr.dashed ? [5, 4] : []);
      ctx.beginPath();
      let pen = false;
      for (let k = 0; k < tr.xy.length; k += 2) {
        const v = ty(tr.xy[k + 1]);
        if (!isFinite(v) || !isFinite(tr.xy[k])) {
          pen = false;
          continue;
        }
        if (pen) ctx.lineTo(px(tr.xy[k]), py(v));
        else ctx.moveTo(px(tr.xy[k]), py(v));
        pen = true;
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    // cursor at the current frame
    const cx = px(frames[timeIndex]);
    ctx.strokeStyle = "#3355bb";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, MARGIN.top);
    ctx.lineTo(cx, MARGIN.top + plotH);
    ctx.stroke();
    ctx.restore();

    // legend, with each trace's value at the current frame
    ctx.font = "11px sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const rows = traces.map((tr) => {
      const v = valueAt(tr.xy, frames[timeIndex]);
      return `${tr.label || "trace"}: ${fmtValue(v)}`;
    });
    // in columns of rows that fill at most about a third of the plot height
    const rowH = 14;
    const perCol = Math.max(
      1,
      Math.min(rows.length, Math.floor((plotH * 0.36 - 4) / rowH)),
    );
    const numCols = Math.ceil(rows.length / perCol);
    const colW = 34 + Math.max(0, ...rows.map((r) => ctx.measureText(r).width));
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(
      MARGIN.left + 6,
      MARGIN.top + 4,
      colW * numCols,
      rowH * Math.min(perCol, rows.length) + 4,
    );
    rows.forEach((r, i) => {
      const x0 = MARGIN.left + 10 + colW * Math.floor(i / perCol);
      const y = MARGIN.top + 6 + rowH * (i % perCol) + rowH / 2;
      ctx.strokeStyle = traces[i].color;
      ctx.lineWidth = 2;
      ctx.setLineDash(traces[i].dashed ? [4, 3] : []);
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + 18, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#333";
      ctx.fillText(r, x0 + 22, y);
    });
  }, [
    traces,
    frames,
    timeIndex,
    bounds,
    width,
    height,
    plotW,
    plotH,
    ty,
    yScale,
    frameLabel,
    yLabel,
  ]);

  const seek = (clientX: number, target: HTMLElement) => {
    const r = target.getBoundingClientRect();
    const f = (clientX - r.left - MARGIN.left) / plotW;
    const x = bounds.xa + Math.min(1, Math.max(0, f)) * (bounds.xb - bounds.xa);
    let best = 0;
    for (let i = 1; i < frames.length; i++) {
      if (Math.abs(frames[i] - x) < Math.abs(frames[best] - x)) best = i;
    }
    onSeek(best);
  };

  return (
    <canvas
      ref={canvasRef}
      style={{
        width,
        height,
        display: "block",
        cursor: "col-resize",
        touchAction: "none",
      }}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        seek(e.clientX, e.target as HTMLElement);
      }}
      onPointerMove={(e) => {
        if (e.buttons & 1) seek(e.clientX, e.target as HTMLElement);
      }}
    />
  );
};

export default TraceStrip;
