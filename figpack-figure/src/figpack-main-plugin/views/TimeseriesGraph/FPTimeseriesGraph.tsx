/* eslint-disable @typescript-eslint/no-explicit-any */
import { FPViewContexts, ZarrGroup } from "../../figpack-interface";
import { useCallback, useEffect, useMemo, useState } from "react";
import TimeScrollView3 from "../../shared/component-time-scroll-view-3/TimeScrollView3";
import { useTimeseriesSelection } from "../../shared/context-timeseries-selection/TimeseriesSelectionContext";
import { ProvideTimeseriesSelectionContext } from "../FPMultiChannelTimeseries";
import { DrawForExportFunction } from "src/figpack-interface";
import { useTimeseriesGraphClient } from "./useTimeseriesGraphClient";
import { createDraw } from "./drawFunction";
import { useTimeAnnotations } from "./useTimeAnnotations";
import {
  ChannelDisplay,
  channelGroups,
  channelName,
  channelPlacements,
  defaultChannelDisplay,
  isStacked,
} from "./channelLayout";
import { AmplitudeControls, ChannelSelector } from "./ChannelControls";
import { channelLabelsMarginWidth } from "./rendering/paintChannelLabels";
import { defaultLabelFontSize } from "../../shared/viewStyle";

export const FPTimeseriesGraph: React.FC<{
  zarrGroup: ZarrGroup;
  contexts: FPViewContexts;
  width: number;
  height: number;
  setDrawForExport?: (draw: DrawForExportFunction) => void;
}> = ({ zarrGroup, contexts, width, height, setDrawForExport }) => {
  return (
    <ProvideTimeseriesSelectionContext context={contexts.timeseriesSelection}>
      <FPTimeseriesGraphChild
        zarrGroup={zarrGroup}
        contexts={contexts}
        width={width}
        height={height}
        setDrawForExport={setDrawForExport}
      />
    </ProvideTimeseriesSelectionContext>
  );
};

export const FPTimeseriesGraphChild: React.FC<{
  zarrGroup: ZarrGroup;
  contexts: FPViewContexts;
  width: number;
  height: number;
  setDrawForExport?: (draw: DrawForExportFunction) => void;
}> = ({ zarrGroup, width, height, setDrawForExport }) => {
  const {
    initializeTimeseriesSelection,
    visibleStartTimeSec,
    visibleEndTimeSec,
  } = useTimeseriesSelection();

  const client = useTimeseriesGraphClient(zarrGroup);

  const [context, setContext] = useState<CanvasRenderingContext2D | null>(null);
  const [canvasWidth, setCanvasWidth] = useState<number>(width);
  const [canvasHeight, setCanvasHeight] = useState<number>(height);
  const [margins, setMargins] = useState<{
    top: number;
    bottom: number;
    left: number;
    right: number;
  } | null>(null);

  useEffect(() => {
    if (!client) return;
    initializeTimeseriesSelection({
      startTimeSec: client.limits.tMin,
      endTimeSec: client.limits.tMax,
      initialVisibleStartTimeSec: client.limits.tMin,
      initialVisibleEndTimeSec: client.limits.tMax,
    });
  }, [initializeTimeseriesSelection, client]);

  const [yRangeMode, setYRangeMode] = useState<"global" | "window">("window");
  const [customYRange, setCustomYRange] = useState<{
    yMin: number;
    yMax: number;
  } | null>(null);

  const [channelDisplay, setChannelDisplay] = useState<ChannelDisplay>(
    defaultChannelDisplay,
  );

  const globalYRange = useMemo(() => {
    let yMin: number | undefined = undefined;
    let yMax: number | undefined = undefined;
    for (const [seriesIndex, s] of (client?.series || []).entries()) {
      if (s.seriesType === "line" || s.seriesType === "marker") {
        if (yMin === undefined || s.yMin < yMin) {
          yMin = s.yMin;
        }
        if (yMax === undefined || s.yMax > yMax) {
          yMax = s.yMax;
        }
      } else if (s.seriesType === "uniform") {
        const scale = channelDisplay.amplitudeScale;
        for (const { offset } of channelPlacements(
          s,
          seriesIndex,
          channelDisplay,
        )) {
          const channelYMin = s.yMin * scale + offset;
          const channelYMax = s.yMax * scale + offset;
          if (yMin === undefined || channelYMin < yMin) {
            yMin = channelYMin;
          }
          if (yMax === undefined || channelYMax > yMax) {
            yMax = channelYMax;
          }
        }
      }
    }
    return { yMin, yMax };
  }, [client, channelDisplay]);

  // Stacked uniform series are labeled by channel name in the left margin,
  // in place of the y tick values
  const hasChannelLabels = useMemo(
    () => !!client?.series.some(isStacked),
    [client],
  );

  const leftMargin = useMemo(() => {
    if (!client || !hasChannelLabels) return undefined;
    const names: string[] = [];
    for (const s of client.series) {
      if (!isStacked(s)) continue;
      for (let ch = 0; ch < s.nChannels; ch++) names.push(channelName(s, ch));
    }
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return undefined;
    const labelsWidth = channelLabelsMarginWidth(ctx, names, client.style);
    // the rotated y label is centered 8.5 + fontSize / 2 from the left edge
    const yLabelWidth = client.yLabel
      ? 8.5 + (client.style.labelFontSize ?? defaultLabelFontSize) + 2
      : 0;
    return Math.max(30, Math.ceil(labelsWidth + yLabelWidth));
  }, [client, hasChannelLabels]);

  const draw = useMemo(() => {
    if (!client) return undefined;
    if (visibleStartTimeSec === undefined) return undefined;
    if (visibleEndTimeSec === undefined) return undefined;
    return createDraw({
      visibleStartTimeSec,
      visibleEndTimeSec,
      client,
      globalYRange: {
        yMin: globalYRange.yMin ?? 0,
        yMax: globalYRange.yMax ?? 10,
      },
      yRangeMode,
      customYRange,
      fixedYRange: client.yRange,
      channelDisplay,
    });
  }, [
    visibleStartTimeSec,
    visibleEndTimeSec,
    client,
    globalYRange,
    yRangeMode,
    customYRange,
    channelDisplay,
  ]);

  const [yRangeUsedByDraw, setYRangeUsedByDraw] = useState<{
    yMin: number;
    yMax: number;
  } | null>(null);

  const yAxisInfo = useMemo(() => {
    return {
      showTicks: !hasChannelLabels,
      yMin: yRangeUsedByDraw ? yRangeUsedByDraw.yMin : 0,
      yMax: yRangeUsedByDraw ? yRangeUsedByDraw.yMax : 10,
      yLabel: client ? client.yLabel : "",
    };
  }, [yRangeUsedByDraw, client, hasChannelLabels]);

  useEffect(() => {
    if (!context) return;
    if (!margins) return;
    if (!draw) return;
    const opts = {
      exporting: false,
      canceled: false,
    };
    draw(context, canvasWidth, canvasHeight, margins, opts).then((result) => {
      if (!result) return;
      setYRangeUsedByDraw(result.yRange);
    });
    return () => {
      opts.canceled = true;
    };
  }, [context, margins, draw, canvasWidth, canvasHeight]);

  const annotation = useTimeAnnotations(
    zarrGroup.path,
    client?.allowAnnotation ?? false,
  );

  const groups = useMemo(() => (client ? channelGroups(client) : []), [client]);
  const nUniformChannels = groups.reduce((n, g) => n + g.channels.length, 0);

  const channelActions = useMemo(() => {
    const actions = [];
    if (hasChannelLabels) {
      actions.push({
        id: "amplitude",
        label: "Amplitude",
        inline: false,
        component: (
          <AmplitudeControls
            amplitudeScale={channelDisplay.amplitudeScale}
            setAmplitudeScale={(amplitudeScale) =>
              setChannelDisplay((d) => ({ ...d, amplitudeScale }))
            }
          />
        ),
      });
    }
    if (nUniformChannels > 1) {
      actions.push({
        id: "channels",
        label: "Channels",
        inline: false,
        component: (
          <ChannelSelector
            groups={groups}
            hidden={channelDisplay.hidden}
            setHidden={(hidden) => setChannelDisplay((d) => ({ ...d, hidden }))}
          />
        ),
      });
    }
    return actions;
  }, [hasChannelLabels, nUniformChannels, groups, channelDisplay]);

  const customToolbarActions = useMemo(() => {
    const divider =
      channelActions.length > 0 && annotation.toolbarActions.length > 0
        ? [
            {
              id: "channel-actions-divider",
              label: "",
              inline: false,
              component: (
                <div
                  style={{
                    width: "1px",
                    height: "20px",
                    backgroundColor: "#dee2e6",
                    margin: "0 4px",
                  }}
                />
              ),
            },
          ]
        : [];
    return [
      ...channelActions,
      ...divider,
      ...annotation.toolbarActions,
      {
        id: "y-range-mode",
        label: "Y Range Mode",
        inline: true,
        component: (
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: "4px",
              cursor: "pointer",
              fontSize: "12px",
              fontWeight: "500",
              color: "#495057",
              userSelect: "none",
            }}
            title="Window Y range (checked) vs Global Y range (unchecked)"
          >
            <input
              type="checkbox"
              checked={yRangeMode === "window"}
              onChange={(e) => {
                setYRangeMode(e.target.checked ? "window" : "global");
              }}
              style={{
                cursor: "pointer",
                width: "14px",
                height: "14px",
              }}
            />
            <span>Y↕</span>
          </label>
        ),
      },
    ];
  }, [yRangeMode, annotation.toolbarActions, channelActions]);

  const gridlineOpts = useMemo(
    () => ({
      hideX: client?.hideXGridlines ?? false,
      hideY: client?.hideYGridlines ?? false,
    }),
    [client],
  );

  const handleZoomY = useCallback(
    (yRange: { yMin: number; yMax: number } | null) => {
      setCustomYRange(yRange);
    },
    [],
  );

  return (
    <TimeScrollView3
      width={width}
      height={height}
      onCanvasElement={(canvas, canvasWidth, canvasHeight, margins) => {
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        setContext(ctx);
        setCanvasWidth(canvasWidth);
        setCanvasHeight(canvasHeight);
        setMargins(margins);
      }}
      yAxisInfo={yAxisInfo}
      leftMargin={leftMargin}
      hideNavToolbar={client?.hideNavToolbar ?? false}
      hideTimeAxisLabels={client?.hideTimeAxisLabels ?? false}
      gridlineOpts={gridlineOpts}
      style={client?.style}
      drawContentForExport={draw}
      setDrawForExport={setDrawForExport}
      customToolbarActions={customToolbarActions}
      onZoomY={handleZoomY}
      onKeyDown={annotation.onKeyDown}
      selectedAnnotationId={annotation.selectedId}
      annotationMarks={client?.allowAnnotation ? annotation.marks : undefined}
      onAnnotateInterval={
        client?.allowAnnotation ? annotation.onAnnotateInterval : undefined
      }
      onAnnotateClick={
        client?.allowAnnotation ? annotation.onAnnotateClick : undefined
      }
      onAnnotateDoubleClick={
        client?.allowAnnotation ? annotation.onAnnotateDoubleClick : undefined
      }
    />
  );
};
