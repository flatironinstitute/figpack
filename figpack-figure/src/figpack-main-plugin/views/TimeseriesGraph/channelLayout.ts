import { TimeseriesSeries, UniformSeries } from "./types";
import { TimeseriesGraphClient } from "./TimeseriesGraphClient";

// Viewer-side display state for the channels of uniform series
export type ChannelDisplay = {
  // keys from channelKey() of the channels the viewer has hidden
  hidden: Set<string>;
  // multiplies the channel data (not the spacing between channels)
  amplitudeScale: number;
};

export const defaultChannelDisplay: ChannelDisplay = {
  hidden: new Set(),
  amplitudeScale: 1,
};

export const channelKey = (seriesIndex: number, channelIndex: number) =>
  `${seriesIndex}:${channelIndex}`;

// A uniform series is stacked when it has a channel spacing; its channels
// are then labeled by name instead of the y axis showing values
export const isStacked = (s: TimeseriesSeries): s is UniformSeries =>
  s.seriesType === "uniform" && !!s.channelSpacing;

export type ChannelPlacement = {
  channelIndex: number;
  // added to the (scaled) channel data; also where the label goes
  offset: number;
};

// The visible channels of a uniform series and their vertical offsets.
// Hidden channels are skipped, so the visible ones close up.
export const channelPlacements = (
  s: UniformSeries,
  seriesIndex: number,
  display: ChannelDisplay,
): ChannelPlacement[] => {
  const ret: ChannelPlacement[] = [];
  let k = 0;
  for (let ch = 0; ch < s.nChannels; ch++) {
    if (display.hidden.has(channelKey(seriesIndex, ch))) continue;
    ret.push({
      channelIndex: ch,
      offset: s.channelSpacing ? -k * s.channelSpacing : 0,
    });
    k++;
  }
  return ret;
};

export const channelName = (s: UniformSeries, channelIndex: number) =>
  s.channelNames[channelIndex] ?? `ch ${channelIndex}`;

// The channels of the stacked uniform series, for the channel selector
export type ChannelEntry = {
  key: string;
  name: string;
  color: string;
};

export type ChannelGroup = {
  seriesName: string;
  channels: ChannelEntry[];
};

export const channelGroups = (
  client: TimeseriesGraphClient,
): ChannelGroup[] => {
  const groups: ChannelGroup[] = [];
  for (const [seriesIndex, s] of client.series.entries()) {
    if (!isStacked(s)) continue;
    const channels: ChannelEntry[] = [];
    for (let ch = 0; ch < s.nChannels; ch++) {
      channels.push({
        key: channelKey(seriesIndex, ch),
        name: channelName(s, ch),
        color: s.colors[ch] || "blue",
      });
    }
    groups.push({
      seriesName: client.seriesNames[seriesIndex] ?? `series ${seriesIndex}`,
      channels,
    });
  }
  return groups;
};
