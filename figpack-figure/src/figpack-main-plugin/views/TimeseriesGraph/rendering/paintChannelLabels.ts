import {
  canvasFont,
  defaultTickFontSize,
  ViewStyle,
} from "../../../shared/viewStyle";

export type ChannelLabel = {
  name: string;
  // y value of the channel's baseline (its offset)
  value: number;
  color: string;
};

const tickLength = 5;
const gapAfterTick = 3;

export const channelLabelFont = (style: ViewStyle) =>
  canvasFont(style.tickFontSize ?? defaultTickFontSize, style);

// Left margin needed to fit the labels to the left of the plot
export const channelLabelsMarginWidth = (
  context: CanvasRenderingContext2D,
  names: string[],
  style: ViewStyle,
) => {
  context.font = channelLabelFont(style);
  let maxWidth = 0;
  for (const name of names) {
    maxWidth = Math.max(maxWidth, context.measureText(name).width);
  }
  return Math.ceil(maxWidth) + tickLength + gapAfterTick + 6;
};

// Draw each label in the left margin at its channel's baseline, with a short
// tick in the channel's color. Labels that would overlap the one above are
// skipped, and so are labels outside the plot area.
export const paintChannelLabels = (
  context: CanvasRenderingContext2D,
  labels: ChannelLabel[],
  options: {
    valueToPixel: (v: number) => number;
    margins: { left: number; top: number; right: number; bottom: number };
    canvasHeight: number;
    style: ViewStyle;
  },
) => {
  const { valueToPixel, margins, canvasHeight, style } = options;
  const fontSize = style.tickFontSize ?? defaultTickFontSize;
  const minGap = fontSize + 2;
  const plotTop = margins.top;
  const plotBottom = canvasHeight - margins.bottom;
  const items = labels
    .map((label) => ({ ...label, y: valueToPixel(label.value) }))
    .filter((item) => item.y >= plotTop - 1 && item.y <= plotBottom + 1)
    .sort((a, b) => a.y - b.y);

  context.save();
  context.font = channelLabelFont(style);
  context.textAlign = "right";
  context.textBaseline = "middle";
  context.lineWidth = 1;
  context.setLineDash([]);
  let lastY: number | undefined = undefined;
  for (const item of items) {
    if (lastY !== undefined && item.y - lastY < minGap) continue;
    lastY = item.y;
    context.strokeStyle = item.color;
    context.beginPath();
    context.moveTo(margins.left - tickLength, item.y);
    context.lineTo(margins.left, item.y);
    context.stroke();
    context.fillStyle = style.textColor ?? "black";
    context.fillText(
      item.name,
      margins.left - tickLength - gapAfterTick,
      item.y,
    );
  }
  context.restore();
};
