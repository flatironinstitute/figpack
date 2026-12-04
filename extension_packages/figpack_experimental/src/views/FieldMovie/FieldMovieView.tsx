import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import TimeTrack from "../LinkedTrajectories/TimeTrack";
import { fmtValue } from "../common/axisTicks";
import FieldPanelCanvas from "./FieldPanelCanvas";
import TraceStrip from "./TraceStrip";
import { dequantize, FieldMovieData, FrameLoader } from "./fieldMovieTypes";

type Props = {
  data: FieldMovieData;
  loader: FrameLoader;
  width: number;
  height: number;
};

type Shown = { index: number; data: Uint8Array | Uint16Array | null };

const CONTROLS_HEIGHT = 66;
const SPEEDS = [0.25, 0.5, 1, 2, 4];

const FieldMovieView: React.FC<Props> = ({ data, loader, width, height }) => {
  const { frames, panels, nx, ny, extent, quantMax } = data;
  const numFrames = frames.length;
  const [timeIndex, setTimeIndex] = useState(() =>
    Math.min(numFrames - 1, Math.max(0, data.initialFrame)),
  );
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [hiddenSets, setHiddenSets] = useState<Set<number>>(new Set());
  const [loadError, setLoadError] = useState<string | null>(null);
  const [shown, setShown] = useState<Shown[]>(() =>
    panels.map(() => ({ index: -1, data: null })),
  );

  const timeRef = useRef(timeIndex);
  const shownRef = useRef(shown);
  useEffect(() => {
    timeRef.current = timeIndex;
  }, [timeIndex]);
  useEffect(() => {
    shownRef.current = shown;
  }, [shown]);

  // Show the current frame of every panel once it is loaded; until then, keep the
  // frame nearest to it that has arrived
  useEffect(() => {
    const accept = (i: number, frame: number, d: Uint8Array | Uint16Array) => {
      setShown((prev) => {
        const cur = timeRef.current;
        const old = prev[i];
        if (
          old.index >= 0 &&
          Math.abs(old.index - cur) <= Math.abs(frame - cur)
        )
          return prev;
        const next = prev.slice();
        next[i] = { index: frame, data: d };
        return next;
      });
    };
    panels.forEach((p, i) => {
      const hit = loader.get(p.dataset, timeIndex);
      if (hit) accept(i, timeIndex, hit);
      else
        loader
          .load(p.dataset, timeIndex)
          .then((d) => accept(i, timeIndex, d))
          .catch((e) =>
            setLoadError(e instanceof Error ? e.message : String(e)),
          );
    });
    // prefetch: ahead while playing, and the neighbors when stepping
    const ahead = playing ? 8 : 2;
    const prefetch: number[] = [];
    for (let k = 1; k <= ahead; k++) prefetch.push(timeIndex + k);
    if (!playing) prefetch.push(timeIndex - 1);
    for (const f of prefetch) {
      if (f < 0 || f >= numFrames) continue;
      for (const p of panels) loader.load(p.dataset, f).catch(() => {});
    }
  }, [timeIndex, panels, loader, playing, numFrames]);

  // Playback: advance at fps * speed frames per second, waiting for frames to load
  const frameRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);
  const posRef = useRef(timeIndex);
  useEffect(() => {
    if (Math.floor(posRef.current) !== timeIndex) posRef.current = timeIndex;
  }, [timeIndex]);
  useEffect(() => {
    if (!playing) return;
    const step = (now: number) => {
      const cur = Math.floor(posRef.current);
      const ready = shownRef.current.every((s) => s.index === cur);
      if (lastRef.current !== null && ready) {
        const elapsed = (now - lastRef.current) / 1000;
        const next = posRef.current + elapsed * data.fps * speed;
        if (next >= numFrames - 1) {
          posRef.current = numFrames - 1;
          setTimeIndex(numFrames - 1);
          setPlaying(false);
          return;
        }
        posRef.current = next;
        if (Math.floor(next) !== cur) setTimeIndex(Math.floor(next));
      }
      lastRef.current = ready ? now : null;
      frameRef.current = requestAnimationFrame(step);
    };
    lastRef.current = null;
    frameRef.current = requestAnimationFrame(step);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      lastRef.current = null;
    };
  }, [playing, speed, numFrames, data.fps]);

  const togglePlay = useCallback(() => {
    if (!playing && timeIndex >= numFrames - 1) {
      posRef.current = 0;
      setTimeIndex(0);
    }
    setPlaying((p) => !p);
  }, [playing, timeIndex, numFrames]);

  const seek = useCallback(
    (i: number) => {
      const j = Math.min(numFrames - 1, Math.max(0, i));
      posRef.current = j;
      setTimeIndex(j);
    },
    [numFrames],
  );

  const panelPointSets = useMemo(
    () =>
      panels.map((_, pi) =>
        data.pointSets.filter(
          (ps, k) => !hiddenSets.has(k) && ps.panels.includes(pi),
        ),
      ),
    [panels, data.pointSets, hiddenSets],
  );

  // value of every panel under the pointer
  const readout = useMemo(() => {
    if (!hover) return null;
    const [x0, x1, y0, y1] = extent;
    const col = Math.min(
      nx - 1,
      Math.max(0, Math.floor(((hover.x - x0) / (x1 - x0)) * nx)),
    );
    const row = Math.min(
      ny - 1,
      Math.max(0, Math.floor(((hover.y - y0) / (y1 - y0)) * ny)),
    );
    return panels.map((p, i) => {
      const d = shown[i].data;
      if (!d) return `${p.title}: …`;
      const q = d[row * nx + col];
      const v = dequantize(q, quantMax, p);
      const clip = q === quantMax ? "≥ " : q === 0 ? "≤ " : "";
      return `${p.title || `panel ${i + 1}`}: ${clip}${fmtValue(v)}`;
    });
  }, [hover, extent, nx, ny, panels, shown, quantMax]);

  const traceHeight = data.traces.length > 0 ? data.traceHeight : 0;
  const panelsHeight = Math.max(60, height - CONTROLS_HEIGHT - traceHeight);
  const numColumns = Math.max(1, Math.min(data.numColumns, panels.length));
  const numRows = Math.ceil(panels.length / numColumns);
  const panelWidth = Math.floor(width / numColumns);
  const panelHeight = Math.floor(panelsHeight / numRows);
  const fmtFrame = (v: number) => `${Number(v.toPrecision(5))}`;

  return (
    <div
      tabIndex={0}
      style={{
        width,
        height,
        position: "relative",
        fontFamily: "sans-serif",
        outline: "none",
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") seek(timeIndex + 1);
        else if (e.key === "ArrowLeft") seek(timeIndex - 1);
        else if (e.key === " ") {
          e.preventDefault();
          togglePlay();
        } else return;
        e.preventDefault();
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", height: panelsHeight }}>
        {panels.map((p, i) => (
          <FieldPanelCanvas
            key={i}
            panel={p}
            frameData={shown[i].data}
            stale={shown[i].index !== timeIndex}
            nx={nx}
            ny={ny}
            extent={extent}
            periodic={data.periodic}
            quantMax={quantMax}
            frames={frames}
            timeIndex={timeIndex}
            pointSets={panelPointSets[i]}
            hover={hover}
            onHover={setHover}
            width={panelWidth}
            height={panelHeight}
          />
        ))}
      </div>
      {traceHeight > 0 && (
        <TraceStrip
          traces={data.traces}
          frames={frames}
          timeIndex={timeIndex}
          frameLabel={data.frameLabel}
          yLabel={data.traceYLabel}
          yScale={data.traceYScale}
          width={width}
          height={traceHeight}
          onSeek={seek}
        />
      )}
      <div
        style={{
          height: CONTROLS_HEIGHT,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 12px",
          boxSizing: "border-box",
          fontSize: 13,
          color: "#333",
          gap: 4,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={togglePlay}
            style={{ minWidth: 72, cursor: "pointer", whiteSpace: "nowrap" }}
            disabled={numFrames < 2}
          >
            {playing ? "❚❚ Pause" : "▶ Play"}
          </button>
          <button
            onClick={() => seek(timeIndex - 1)}
            title="Previous frame (←)"
            style={{ cursor: "pointer" }}
          >
            ◀
          </button>
          <button
            onClick={() => seek(timeIndex + 1)}
            title="Next frame (→)"
            style={{ cursor: "pointer" }}
          >
            ▶
          </button>
          <div style={{ flex: 1, minWidth: 80 }}>
            {numFrames > 1 && (
              <TimeTrack times={frames} timeIndex={timeIndex} onSeek={seek} />
            )}
          </div>
          <div
            style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
          >
            {data.frameLabel ? `${data.frameLabel} = ` : ""}
            {fmtFrame(frames[timeIndex])}
          </div>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            title="Playback speed"
          >
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                {s}x
              </option>
            ))}
          </select>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            color: "#555",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          {data.pointSets.map((ps, k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={!hiddenSets.has(k)}
                onChange={() =>
                  setHiddenSets((prev) => {
                    const next = new Set(prev);
                    if (next.has(k)) next.delete(k);
                    else next.add(k);
                    return next;
                  })
                }
              />{" "}
              {ps.name}
            </label>
          ))}
          <span
            style={{
              flex: 1,
              overflow: "hidden",
              textOverflow: "ellipsis",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {loadError ? (
              <span style={{ color: "red" }}>
                Error loading frames: {loadError}
              </span>
            ) : hover && readout ? (
              <>
                ({fmtValue(hover.x)}, {fmtValue(hover.y)}) —{" "}
                {readout.join(" · ")}
              </>
            ) : (
              <span style={{ color: "#888" }}>
                Hover a field to read every panel at that point; ← → step
                frames, space plays
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
};

export default FieldMovieView;
