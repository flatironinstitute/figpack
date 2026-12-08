// SVG export utilities for converting Canvas2D operations to SVG

export interface SVGContext {
  // Canvas2D-like interface for SVG generation
  strokeStyle: string | CanvasGradient | CanvasPattern;
  fillStyle: string | CanvasGradient | CanvasPattern;
  lineWidth: number;
  globalAlpha: number;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  canvas: { width: number; height: number };

  // Drawing methods
  beginPath(): void;
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void;
  rect(x: number, y: number, width: number, height: number): void;
  ellipse(
    x: number,
    y: number,
    radiusX: number,
    radiusY: number,
    rotation: number,
    startAngle: number,
    endAngle: number,
  ): void;
  stroke(): void;
  fill(): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  strokeRect(x: number, y: number, width: number, height: number): void;
  fillText(text: string, x: number, y: number): void;
  measureText(text: string): TextMetrics;
  clearRect(x: number, y: number, width: number, height: number): void;
  setLineDash(segments: number[]): void;
  getLineDash(): number[];
  save(): void;
  restore(): void;
  clip(): void;
  translate(x: number, y: number): void;
  rotate(angle: number): void;

  // ImageData methods for spectrogram support
  createImageData(width: number, height: number): ImageData;
  putImageData(imageData: ImageData, dx: number, dy: number): void;

  // SVG-specific methods
  getSVG(): string;
}

class SVGContextImpl implements SVGContext {
  private svgElements: string[] = [];
  private currentPath: string[] = [];
  private stateStack: Array<{
    strokeStyle: string | CanvasGradient | CanvasPattern;
    fillStyle: string | CanvasGradient | CanvasPattern;
    lineWidth: number;
    globalAlpha: number;
    font: string;
    textAlign: CanvasTextAlign;
    textBaseline: CanvasTextBaseline;
    lineDash: number[];
    transform: { translateX: number; translateY: number; rotation: number };
    activeClipPathId: string | null;
  }> = [];
  private lineDash: number[] = [];
  private activeClipPathId: string | null = null;
  private clipPathDefs: Map<string, string> = new Map();
  private nextClipPathId = 0;
  private transform = { translateX: 0, translateY: 0, rotation: 0 };

  public strokeStyle: string | CanvasGradient | CanvasPattern = "black";
  public fillStyle: string | CanvasGradient | CanvasPattern = "black";
  public lineWidth: number = 1;
  public globalAlpha: number = 1;
  public font: string = "10px sans-serif";
  public textAlign: CanvasTextAlign = "start";
  public textBaseline: CanvasTextBaseline = "alphabetic";
  public canvas: { width: number; height: number };

  constructor(width: number, height: number) {
    this.canvas = { width, height };
  }

  private measureContext: CanvasRenderingContext2D | null = null;

  // Text is measured on an offscreen canvas with the current font
  measureText(text: string): TextMetrics {
    if (!this.measureContext) {
      this.measureContext = document.createElement("canvas").getContext("2d");
    }
    const ctx = this.measureContext;
    if (!ctx) {
      // rough fallback: 0.6 em per character
      const size = parseFloat(this.font) || 10;
      return { width: 0.6 * size * text.length } as TextMetrics;
    }
    ctx.font = this.font;
    return ctx.measureText(text);
  }

  private colorToString(
    color: string | CanvasGradient | CanvasPattern,
  ): string {
    if (typeof color === "string") {
      return color;
    }
    return "black"; // Fallback for gradients/patterns
  }

  private getOpacityAttr(): string {
    return this.globalAlpha !== 1 ? ` opacity="${this.globalAlpha}"` : "";
  }

  private getClipPathAttr(): string {
    return this.activeClipPathId
      ? ` clip-path="url(#${this.activeClipPathId})"`
      : "";
  }

  private getTransformAttr(): string {
    if (
      this.transform.rotation !== 0 ||
      this.transform.translateX !== 0 ||
      this.transform.translateY !== 0
    ) {
      const rotationDeg = (this.transform.rotation * 180) / Math.PI;
      return ` transform="translate(${this.transform.translateX}, ${this.transform.translateY}) rotate(${rotationDeg})"`;
    }
    return "";
  }

  beginPath(): void {
    this.currentPath = [];
  }

  moveTo(x: number, y: number): void {
    this.currentPath.push(`M ${x} ${y}`);
  }

  lineTo(x: number, y: number): void {
    this.currentPath.push(`L ${x} ${y}`);
  }

  arc(
    x: number,
    y: number,
    radius: number,
    startAngle: number,
    endAngle: number,
  ): void {
    // Convert arc to SVG path
    const startX = x + radius * Math.cos(startAngle);
    const startY = y + radius * Math.sin(startAngle);
    const endX = x + radius * Math.cos(endAngle);
    const endY = y + radius * Math.sin(endAngle);

    const largeArcFlag = endAngle - startAngle > Math.PI ? 1 : 0;

    if (startAngle === 0 && endAngle === Math.PI * 2) {
      // Full circle
      this.currentPath.push(`M ${x - radius} ${y}`);
      this.currentPath.push(`A ${radius} ${radius} 0 1 1 ${x + radius} ${y}`);
      this.currentPath.push(`A ${radius} ${radius} 0 1 1 ${x - radius} ${y}`);
    } else {
      this.currentPath.push(`M ${startX} ${startY}`);
      this.currentPath.push(
        `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endX} ${endY}`,
      );
    }
  }

  rect(x: number, y: number, width: number, height: number): void {
    this.currentPath.push(`M ${x} ${y}`);
    this.currentPath.push(`L ${x + width} ${y}`);
    this.currentPath.push(`L ${x + width} ${y + height}`);
    this.currentPath.push(`L ${x} ${y + height}`);
    this.currentPath.push(`Z`);
  }

  ellipse(
    x: number,
    y: number,
    radiusX: number,
    _radiusY: number,
    _rotation: number,
    startAngle: number,
    endAngle: number,
  ): void {
    // Simplified ellipse implementation - treat as circle for now
    this.arc(x, y, radiusX, startAngle, endAngle);
  }

  stroke(): void {
    if (this.currentPath.length === 0) return;

    const pathData = this.currentPath.join(" ");
    const strokeDashArray =
      this.lineDash.length > 0
        ? ` stroke-dasharray="${this.lineDash.join(",")}"`
        : "";

    this.svgElements.push(
      `<path d="${pathData}" fill="none" stroke="${this.colorToString(this.strokeStyle)}" stroke-width="${this.lineWidth}"${strokeDashArray}${this.getOpacityAttr()}${this.getClipPathAttr()}${this.getTransformAttr()} />`,
    );
  }

  fill(): void {
    if (this.currentPath.length === 0) return;

    const pathData = this.currentPath.join(" ");

    this.svgElements.push(
      `<path d="${pathData}" fill="${this.colorToString(this.fillStyle)}" stroke="none"${this.getOpacityAttr()}${this.getClipPathAttr()}${this.getTransformAttr()} />`,
    );
  }

  fillRect(x: number, y: number, width: number, height: number): void {
    this.svgElements.push(
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${this.colorToString(this.fillStyle)}"${this.getOpacityAttr()}${this.getClipPathAttr()}${this.getTransformAttr()} />`,
    );
  }

  strokeRect(x: number, y: number, width: number, height: number): void {
    this.svgElements.push(
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="none" stroke="${this.colorToString(this.strokeStyle)}" stroke-width="${this.lineWidth}"${this.getOpacityAttr()}${this.getClipPathAttr()}${this.getTransformAttr()} />`,
    );
  }

  fillText(text: string, x: number, y: number): void {
    // Parse font for SVG attributes
    const fontSizeNum = parseFloat(this.font.match(/(\d+)px/)?.[1] || "10");
    const fontFamily = this.font.includes("Arial")
      ? "Arial"
      : this.font.includes("monospace")
        ? "monospace"
        : this.font.includes("sans-serif")
          ? "sans-serif"
          : "Arial";

    // Handle text alignment
    let textAnchor = "start";
    if (this.textAlign === "center") textAnchor = "middle";
    else if (this.textAlign === "right" || this.textAlign === "end")
      textAnchor = "end";

    // Adjust y coordinate to simulate text baseline instead of using
    // dominant-baseline, which Adobe Illustrator does not support well.
    // SVG default baseline is "alphabetic" (baseline at y).
    let adjustedY = y;
    if (this.textBaseline === "top") {
      // "top" means the top of the text em-box is at y, so shift down
      adjustedY = y + fontSizeNum * 0.8;
    } else if (this.textBaseline === "middle") {
      // "middle" means the vertical center of the text is at y
      adjustedY = y + fontSizeNum * 0.35;
    }
    // "alphabetic" and "bottom" use default SVG positioning (no adjustment)

    this.svgElements.push(
      `<text x="${x}" y="${adjustedY}" fill="${this.colorToString(this.fillStyle)}" font-size="${fontSizeNum}" font-family="${fontFamily}" text-anchor="${textAnchor}"${this.getOpacityAttr()}${this.getClipPathAttr()}${this.getTransformAttr()}>${text}</text>`,
    );
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    // For SVG, we can add a white rectangle to simulate clearing
    this.svgElements.push(
      `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="white"${this.getClipPathAttr()}${this.getTransformAttr()} />`,
    );
  }

  setLineDash(segments: number[]): void {
    this.lineDash = [...segments];
  }

  getLineDash(): number[] {
    return [...this.lineDash];
  }

  save(): void {
    this.stateStack.push({
      strokeStyle: this.strokeStyle,
      fillStyle: this.fillStyle,
      lineWidth: this.lineWidth,
      globalAlpha: this.globalAlpha,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
      lineDash: [...this.lineDash],
      transform: { ...this.transform },
      activeClipPathId: this.activeClipPathId,
    });
  }

  restore(): void {
    const state = this.stateStack.pop();
    if (state) {
      this.strokeStyle = state.strokeStyle;
      this.fillStyle = state.fillStyle;
      this.lineWidth = state.lineWidth;
      this.globalAlpha = state.globalAlpha;
      this.font = state.font;
      this.textAlign = state.textAlign;
      this.textBaseline = state.textBaseline;
      this.lineDash = state.lineDash;
      this.transform = state.transform;
      this.activeClipPathId = state.activeClipPathId;
    }
  }

  clip(): void {
    if (this.currentPath.length > 0) {
      const pathData = this.currentPath.join(" ");
      const id = `clipPath${this.nextClipPathId++}`;
      this.clipPathDefs.set(
        id,
        `<clipPath id="${id}"><path d="${pathData}" /></clipPath>`,
      );
      this.activeClipPathId = id;
    }
  }

  translate(x: number, y: number): void {
    this.transform.translateX += x;
    this.transform.translateY += y;
  }

  rotate(angle: number): void {
    this.transform.rotation += angle;
  }

  createImageData(width: number, height: number): ImageData {
    // Create a real ImageData object using a temporary canvas
    // This ensures full compatibility with the Canvas API
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = width;
    tempCanvas.height = height;
    const tempCtx = tempCanvas.getContext("2d");

    if (!tempCtx) {
      throw new Error(
        "Failed to create temporary canvas context for ImageData",
      );
    }

    return tempCtx.createImageData(width, height);
  }

  putImageData(imageData: ImageData, dx: number, dy: number): void {
    // Convert ImageData to PNG and embed as SVG image element
    const canvas = document.createElement("canvas");
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      console.error("Failed to create canvas context for ImageData conversion");
      return;
    }

    // Put the ImageData onto the temporary canvas
    ctx.putImageData(imageData, 0, 0);

    // Convert canvas to base64 PNG
    const dataURL = canvas.toDataURL("image/png");

    // Create SVG image element. Like the other elements, it carries the
    // current transform as an attribute, so the active clip path (recorded
    // in untransformed coordinates) lines up with it; adding the translation
    // to x and y instead clips the image away inside a layout.
    this.svgElements.push(
      `<image x="${dx}" y="${dy}" width="${imageData.width}" height="${imageData.height}" href="${dataURL}"${this.getOpacityAttr()}${this.getClipPathAttr()}${this.getTransformAttr()} />`,
    );
  }

  getSVG(): string {
    const defs =
      this.clipPathDefs.size > 0
        ? `<defs>${Array.from(this.clipPathDefs.values()).join("")}</defs>`
        : "";
    const elements = this.svgElements.join("\n  ");

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${this.canvas.width}" height="${this.canvas.height}" xmlns="http://www.w3.org/2000/svg">
  ${defs}
  ${elements}
</svg>`;
  }
}

export function createSVGContext(width: number, height: number): SVGContext {
  return new SVGContextImpl(width, height);
}

export function downloadSVG(svgContent: string, filename: string): void {
  const blob = new Blob([svgContent], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
