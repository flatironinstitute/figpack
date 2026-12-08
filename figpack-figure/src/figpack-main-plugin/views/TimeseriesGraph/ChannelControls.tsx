import { FunctionComponent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChannelEntry, ChannelGroup } from "./channelLayout";

const buttonStyle: React.CSSProperties = {
  padding: "4px 8px",
  border: "1px solid #ced4da",
  borderRadius: "4px",
  backgroundColor: "#ffffff",
  color: "#495057",
  cursor: "pointer",
  fontSize: "12px",
  fontWeight: "500",
  whiteSpace: "nowrap",
};

const smallButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  padding: "1px 6px",
  fontSize: "11px",
};

// Toolbar button that opens a checklist for showing and hiding channels.
// The list is rendered in a portal above the button, since the toolbar row
// clips its content.
export const ChannelSelector: FunctionComponent<{
  groups: ChannelGroup[];
  hidden: Set<string>;
  setHidden: (hidden: Set<string>) => void;
}> = ({ groups, hidden, setHidden }) => {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const open = anchor !== null;
  const setOpen = (o: boolean) =>
    setAnchor(o ? (buttonRef.current?.getBoundingClientRect() ?? null) : null);
  const [filter, setFilter] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  // Close on a click outside or on Escape
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !buttonRef.current?.contains(target) &&
        !popupRef.current?.contains(target)
      )
        setAnchor(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAnchor(null);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const allKeys = useMemo(
    () => groups.flatMap((g) => g.channels.map((c) => c.key)),
    [groups],
  );
  const nShown = allKeys.filter((k) => !hidden.has(k)).length;

  const filterLower = filter.trim().toLowerCase();
  const filteredGroups = groups
    .map((g) => ({
      ...g,
      channels: filterLower
        ? g.channels.filter((c) => c.name.toLowerCase().includes(filterLower))
        : g.channels,
    }))
    .filter((g) => g.channels.length > 0);
  const filteredKeys = filteredGroups.flatMap((g) =>
    g.channels.map((c) => c.key),
  );

  // Show or hide the channels matching the filter (all when no filter)
  const setFilteredShown = (shown: boolean) => {
    const next = new Set(hidden);
    for (const k of filteredKeys) {
      if (shown) next.delete(k);
      else next.add(k);
    }
    setHidden(next);
  };

  const toggle = (key: string) => {
    const next = new Set(hidden);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setHidden(next);
  };

  const showOnly = (key: string) => {
    setHidden(new Set(allKeys.filter((k) => k !== key)));
  };

  return (
    <div>
      <button
        ref={buttonRef}
        style={{
          ...buttonStyle,
          backgroundColor: open ? "#e9ecef" : "#ffffff",
        }}
        onClick={() => setOpen(!open)}
        title="Show or hide channels"
      >
        Channels
        {nShown < allKeys.length ? ` (${nShown}/${allKeys.length})` : ""}
      </button>
      {anchor &&
        createPortal(
          <div
            ref={popupRef}
            style={{
              position: "fixed",
              bottom: window.innerHeight - anchor.top + 6,
              left: Math.max(4, Math.min(anchor.left, window.innerWidth - 244)),
              zIndex: 1000,
              width: 240,
              maxHeight: Math.max(150, anchor.top - 12),
              display: "flex",
              flexDirection: "column",
              background: "white",
              border: "1px solid #ced4da",
              borderRadius: "4px",
              boxShadow: "0 2px 8px rgba(0,0,0,0.15)",
              fontSize: "12px",
              color: "#212529",
            }}
          >
            <div
              style={{
                padding: "6px 8px",
                borderBottom: "1px solid #dee2e6",
                display: "flex",
                flexDirection: "column",
                gap: "6px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span style={{ flex: 1, color: "#6c757d" }}>
                  {nShown} of {allKeys.length} shown
                </span>
                <button
                  style={smallButtonStyle}
                  onClick={() => setFilteredShown(true)}
                  title={
                    filterLower ? "Show the matching channels" : "Show all"
                  }
                >
                  {filterLower ? "Show" : "All"}
                </button>
                <button
                  style={smallButtonStyle}
                  onClick={() => setFilteredShown(false)}
                  title={
                    filterLower ? "Hide the matching channels" : "Hide all"
                  }
                >
                  {filterLower ? "Hide" : "None"}
                </button>
              </div>
              {allKeys.length > 8 && (
                <input
                  type="text"
                  value={filter}
                  placeholder="Filter by name"
                  onChange={(e) => setFilter(e.target.value)}
                  style={{
                    fontSize: "12px",
                    padding: "2px 4px",
                    border: "1px solid #ced4da",
                    borderRadius: "3px",
                  }}
                />
              )}
            </div>
            <div style={{ overflowY: "auto", padding: "4px 0" }}>
              {filteredGroups.map((g) => (
                <div key={g.seriesName}>
                  {groups.length > 1 && (
                    <div
                      style={{
                        padding: "4px 8px 2px",
                        fontWeight: 600,
                        color: "#6c757d",
                      }}
                    >
                      {g.seriesName}
                    </div>
                  )}
                  {g.channels.map((c) => (
                    <ChannelRow
                      key={c.key}
                      channel={c}
                      shown={!hidden.has(c.key)}
                      onToggle={() => toggle(c.key)}
                      onShowOnly={() => showOnly(c.key)}
                    />
                  ))}
                </div>
              ))}
              {filteredGroups.length === 0 && (
                <div style={{ padding: "4px 8px", color: "#6c757d" }}>
                  No matching channels
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};

const ChannelRow: FunctionComponent<{
  channel: ChannelEntry;
  shown: boolean;
  onToggle: () => void;
  onShowOnly: () => void;
}> = ({ channel, shown, onToggle, onShowOnly }) => {
  const [hover, setHover] = useState(false);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "6px",
        padding: "1px 8px",
        background: hover ? "#f1f3f5" : undefined,
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <label
        style={{
          flex: 1,
          display: "flex",
          alignItems: "center",
          gap: "6px",
          cursor: "pointer",
          userSelect: "none",
          minWidth: 0,
        }}
      >
        <input
          type="checkbox"
          checked={shown}
          onChange={onToggle}
          style={{ margin: 0, cursor: "pointer" }}
        />
        <span
          style={{
            width: 10,
            height: 3,
            background: channel.color,
            flexShrink: 0,
          }}
        />
        <span
          style={{
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {channel.name}
        </span>
      </label>
      <button
        style={{
          ...smallButtonStyle,
          visibility: hover ? "visible" : "hidden",
        }}
        onClick={onShowOnly}
        title="Show only this channel"
      >
        only
      </button>
    </div>
  );
};

// Buttons that scale the trace amplitudes, keeping the channel spacing
export const AmplitudeControls: FunctionComponent<{
  amplitudeScale: number;
  setAmplitudeScale: (scale: number) => void;
}> = ({ amplitudeScale, setAmplitudeScale }) => {
  const factor = 1.5;
  const isDefault = Math.abs(amplitudeScale - 1) < 1e-6;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "2px" }}>
      <button
        style={buttonStyle}
        onClick={() => setAmplitudeScale(amplitudeScale / factor)}
        title="Decrease trace amplitude"
      >
        A−
      </button>
      <button
        style={buttonStyle}
        onClick={() => setAmplitudeScale(amplitudeScale * factor)}
        title="Increase trace amplitude"
      >
        A+
      </button>
      {!isDefault && (
        <button
          style={{ ...buttonStyle, border: "none", padding: "4px 2px" }}
          onClick={() => setAmplitudeScale(1)}
          title="Reset trace amplitude"
        >
          ×{formatScale(amplitudeScale)}
        </button>
      )}
    </div>
  );
};

const formatScale = (scale: number) =>
  scale >= 10
    ? scale.toFixed(0)
    : scale >= 1
      ? scale.toFixed(1)
      : scale.toPrecision(2);
