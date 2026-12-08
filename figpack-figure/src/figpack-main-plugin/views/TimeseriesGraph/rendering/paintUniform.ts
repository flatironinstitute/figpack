import { UniformSeries, UniformSeriesData } from "../types";
import { ChannelPlacement } from "../channelLayout";

type UniformPaintOptions = {
  timeToPixel: (t: number) => number;
  valueToPixel: (v: number) => number;
  placements: ChannelPlacement[];
  amplitudeScale: number;
};

export const paintUniformWithData = (
  context: CanvasRenderingContext2D,
  series: UniformSeries,
  data: UniformSeriesData,
  options: UniformPaintOptions,
) => {
  if (data.isDownsampled) {
    paintDownsampledChannels(context, data, series, options);
  } else {
    paintOriginalChannels(context, data, series, options);
  }
};

const paintOriginalChannels = (
  context: CanvasRenderingContext2D,
  visibleData: UniformSeriesData,
  series: UniformSeries,
  options: UniformPaintOptions,
) => {
  const { timeToPixel, valueToPixel, placements, amplitudeScale } = options;

  for (const { channelIndex, offset } of placements) {
    const color = series.colors[channelIndex] || "blue";
    const dataArray = visibleData.data[channelIndex];

    context.strokeStyle = color;
    context.lineWidth = series.width;
    context.setLineDash([]);

    context.beginPath();
    for (let i = 0; i < visibleData.length; i++) {
      const time = visibleData.startTimeSec + i / visibleData.samplingFrequency;
      const value = dataArray[i] * amplitudeScale + offset;
      const x = timeToPixel(time);
      const y = valueToPixel(value);

      if (i === 0) {
        context.moveTo(x, y);
      } else {
        context.lineTo(x, y);
      }
    }
    context.stroke();
  }
};

const paintDownsampledChannels = (
  context: CanvasRenderingContext2D,
  visibleData: UniformSeriesData,
  series: UniformSeries,
  options: UniformPaintOptions,
) => {
  const { timeToPixel, valueToPixel, placements, amplitudeScale } = options;

  for (const { channelIndex, offset } of placements) {
    const color = series.colors[channelIndex] || "blue";
    const minMaxData = visibleData.data[channelIndex];

    context.strokeStyle = color;
    context.lineWidth = series.width;
    context.setLineDash([]);

    context.beginPath();
    for (let i = 0; i < visibleData.length; i++) {
      const time = visibleData.startTimeSec + i / visibleData.samplingFrequency;
      const minValue = minMaxData[i * 2] * amplitudeScale + offset;
      const maxValue = minMaxData[i * 2 + 1] * amplitudeScale + offset;
      const x = timeToPixel(time);
      const yMin = valueToPixel(minValue);
      const yMax = valueToPixel(maxValue);

      // Draw vertical line from min to max
      context.moveTo(x, yMin);
      context.lineTo(x, yMax);
    }
    context.stroke();
  }
};
