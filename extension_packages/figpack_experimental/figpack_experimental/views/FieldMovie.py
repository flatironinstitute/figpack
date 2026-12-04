"""
Side-by-side 2D scalar fields over a shared frame axis (time, or a swept parameter),
with a linked crosshair, point overlays and traces synchronized to the frame
"""

from typing import List, Optional, Sequence, Union

import numpy as np

import figpack
from figpack.core._figure_spec import SpecProp, SpecSchema
from .experimental_extension import experimental_extension

# 17 evenly spaced anchors (hex RGB) of each built-in colormap, sampled from matplotlib
COLORMAP_ANCHORS = {
    "viridis": "44015448186a472d7b4240863b528b33638d2c728e26828e21918c1fa08828ae803fbc735ec96284d44baddc30d8e219fde725",
    "magma": "0000040a08221d114736106b51127c6a1c818326819c2e7fb73779d0416fe75263f56b5cfc8961fea772fec488fde2a3fcfdbf",
    "cividis": "00224e002e6a1a386f32436d434e6c535a6d61656f6f70737d7c788c88789b9476aba072bcae6ccdbb63dec958f0d846fee838",
    "gray": "000000101010202020303030404040505050606060707070808080909090a0a0a0b0b0b0c0c0c0d0d0d0e0e0e0f0f0f0ffffff",
    "RdBu_r": "0530611752902a71b23f8ec06bacd19bc9e0c2ddece0ecf3f7f6f6fbe5d8fbccb4f5aa89e48066d05548ba2832930e2667001f",
    "coolwarm": "3b4cc04e68d86282ea779af78db0fea3c2feb9d0f9ccd9eddddcdcecd3c5f5c4acf7b093f4987aeb7d62dd5f4bca3b37b40426",
    "PuOr_r": "2d004b4518715f3a917b6aa89990bfb7b1d5cfcfe5e4e5f0f7f7f6fce8cdfed59ffdbc6bee9b39d97b12bd61099e4c077f3b08",
}
DIVERGING = ("RdBu_r", "coolwarm", "PuOr_r")

# Quantization levels: the top code marks NaN (drawn transparent)
QUANT = {"uint8": (np.uint8, 255), "uint16": (np.uint16, 65535)}

TRACE_COLORS = ["#2a78d6", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#6250d6"]


def _colormap_lut(colormap: Union[str, Sequence[str]]) -> np.ndarray:
    """256 x 3 uint8 lookup table from a built-in name or a list of CSS hex colors"""
    if isinstance(colormap, str):
        if colormap in COLORMAP_ANCHORS:
            h = COLORMAP_ANCHORS[colormap]
            anchors = [h[i : i + 6] for i in range(0, len(h), 6)]
        else:
            try:
                import matplotlib  # optional

                cm = matplotlib.colormaps[colormap]
            except Exception:
                raise ValueError(
                    f"unknown colormap {colormap!r}: use one of {sorted(COLORMAP_ANCHORS)}, "
                    "a list of hex colors, or a matplotlib colormap name (needs matplotlib)"
                )
            rgb = cm(np.linspace(0, 1, 256))[:, :3]
            return np.round(rgb * 255).astype(np.uint8)
    else:
        anchors = [c.lstrip("#") for c in colormap]
        if len(anchors) < 2 or any(len(a) != 6 for a in anchors):
            raise ValueError(
                "a custom colormap is a list of at least two #rrggbb colors"
            )
    a = np.array([[int(s[k : k + 2], 16) for k in (0, 2, 4)] for s in anchors], float)
    xs = np.linspace(0, 1, len(a))
    t = np.linspace(0, 1, 256)
    return np.round(
        np.stack([np.interp(t, xs, a[:, c]) for c in range(3)], axis=1)
    ).astype(np.uint8)


class FieldPanel:
    """One panel of a FieldMovie: a scalar field at every frame."""

    def __init__(
        self,
        *,
        data: np.ndarray,
        title: str = "",
        colormap: Optional[Union[str, Sequence[str]]] = None,
        vmin: Optional[float] = None,
        vmax: Optional[float] = None,
        scale: Optional[str] = None,
        colorbar_label: str = "",
    ):
        """
        Args:
            data: Array of shape (num_frames, ny, nx); row 0 is drawn at the bottom
                (y increases upward). NaN is drawn transparent.
            title: Panel title
            colormap, vmin, vmax, scale: Override the FieldMovie defaults for this
                panel (see FieldMovie). A panel with its own vmin/vmax is left out
                of the shared color range.
            colorbar_label: Label of the colorbar, e.g. "vorticity"
        """
        data = np.asarray(data)
        if data.ndim != 3:
            raise ValueError(
                f"data must have shape (num_frames, ny, nx), got {data.shape}"
            )
        if data.shape[1] < 2 or data.shape[2] < 2:
            raise ValueError("fields must be at least 2 x 2")
        if scale is not None and scale not in ("linear", "log"):
            raise ValueError("scale must be 'linear' or 'log'")
        self.data = data
        self.title = title
        self.colormap = colormap
        self.vmin = vmin
        self.vmax = vmax
        self.scale = scale
        self.colorbar_label = colorbar_label


class FieldMovie(figpack.ExtensionView):
    """
    Several 2D scalar fields drawn side by side at a shared frame, with a slider and
    playback. The frame axis is usually time but can be any swept parameter (for
    example a strain). Hovering a point shows a crosshair and the value of every
    panel there. Point sets (tracers, particle clouds) can be drawn over a panel with
    tails, and traces (for example a diagnostic against time) can be drawn in a strip
    below the panels with a cursor at the current frame; clicking the strip seeks.

    Fields are quantized (uint8 by default, uint16 for finer readout) over each
    panel's color range and stored one frame per chunk, so the viewer loads only the
    frames it shows. Values outside the color range are clipped.

    Usage:
        view = FieldMovie(
            frames=t, frame_label="t",
            panels=[FieldPanel(data=w_frozen, title="frozen"),
                    FieldPanel(data=w_moving, title="co-moving")],
            colormap="RdBu_r", extent=(0, 512, 0, 512), periodic=True,
        )
        view.add_points(1, positions=pair_xy, tail_length=60)
        view.add_trace(t, median_sep, label="median separation")
    """

    spec_schema = SpecSchema(
        view_type="experimental.FieldMovie",
        description="2D scalar fields side by side over a shared frame axis (time or a swept parameter), with a slider, playback, a linked crosshair, point overlays and synchronized traces.",
        props=[
            SpecProp(
                "frame_label",
                "string",
                "Label of the frame axis, e.g. 't' or 'strain'.",
            ),
            SpecProp(
                "num_columns",
                "number",
                "Number of panel columns; panels fill rows left to right (default: all in one row).",
            ),
            SpecProp("fps", "number", "Playback rate at 1x, in frames per second."),
        ],
    )

    def __init__(
        self,
        *,
        frames: np.ndarray,
        panels: Sequence[FieldPanel],
        frame_label: str = "",
        colormap: Union[str, Sequence[str]] = "viridis",
        vmin: Optional[float] = None,
        vmax: Optional[float] = None,
        symmetric: Optional[bool] = None,
        scale: str = "linear",
        shared_color_range: bool = True,
        extent: Optional[Sequence[float]] = None,
        periodic: bool = False,
        quantization: str = "uint8",
        num_columns: Optional[int] = None,
        initial_frame: int = 0,
        fps: float = 15.0,
        trace_height: int = 130,
        trace_y_label: str = "",
        trace_y_scale: str = "linear",
    ):
        """
        Args:
            frames: Value of the frame axis at each frame, shape (num_frames,),
                strictly increasing (times, or the values of a swept parameter)
            panels: The panels, all with the same (num_frames, ny, nx) shape
            frame_label: Label of the frame axis, e.g. "t / tau_min" or "strain"
            colormap: Default colormap: one of viridis, magma, cividis, gray, RdBu_r,
                coolwarm, PuOr_r, a list of #rrggbb colors, or any matplotlib
                colormap name (needs matplotlib)
            vmin, vmax: Default color range (default: from the data, see symmetric)
            symmetric: Make the default color range symmetric about zero, from the
                99.5th percentile of |value| (default: True for the diverging
                colormaps RdBu_r, coolwarm and PuOr_r)
            scale: "linear" or "log" (log maps log10 of the value; values <= 0 are
                drawn transparent)
            shared_color_range: Use one color range for every panel that does not
                set its own, so panels can be compared by color
            extent: (x0, x1, y0, y1) of the field in data units (default: pixel
                indices, (0, nx, 0, ny)). Point positions are in these units.
            periodic: The domain is periodic: point positions are wrapped into the
                extent and tails are broken where they cross the boundary
            quantization: "uint8" (default) or "uint16" (larger, finer readout)
            num_columns: Number of panel columns (default: all panels in one row)
            initial_frame: Index of the frame shown when the view opens
            fps: Playback rate at 1x, in frames per second
            trace_height: Height in pixels of the trace strip (when there are traces)
            trace_y_label: Label of the trace strip's vertical axis
            trace_y_scale: "linear" or "log" for the trace strip
        """
        super().__init__(
            extension=experimental_extension, view_type="experimental.FieldMovie"
        )
        frames = np.asarray(frames, dtype=np.float64).ravel()
        if len(frames) < 1:
            raise ValueError("at least one frame is required")
        if len(frames) > 1 and np.any(np.diff(frames) <= 0):
            raise ValueError("frames must be strictly increasing")
        if len(panels) == 0:
            raise ValueError("at least one panel is required")
        shape = panels[0].data.shape
        for i, p in enumerate(panels):
            if p.data.shape != shape:
                raise ValueError(
                    f"panel {i} has shape {p.data.shape}; expected {shape}"
                )
        if shape[0] != len(frames):
            raise ValueError(
                f"panels have {shape[0]} frames but frames has {len(frames)} values"
            )
        if scale not in ("linear", "log"):
            raise ValueError("scale must be 'linear' or 'log'")
        if trace_y_scale not in ("linear", "log"):
            raise ValueError("trace_y_scale must be 'linear' or 'log'")
        if quantization not in QUANT:
            raise ValueError(f"quantization must be one of {sorted(QUANT)}")
        if num_columns is not None and num_columns < 1:
            raise ValueError("num_columns must be at least 1")
        if not 0 <= initial_frame < len(frames):
            raise ValueError("initial_frame out of range")
        if fps <= 0:
            raise ValueError("fps must be positive")
        _, ny, nx = shape
        if extent is None:
            extent = (0.0, float(nx), 0.0, float(ny))
        if len(extent) != 4 or extent[0] >= extent[1] or extent[2] >= extent[3]:
            raise ValueError("extent must be (x0, x1, y0, y1) with x0 < x1 and y0 < y1")
        _colormap_lut(colormap)  # validate early
        for p in panels:
            if p.colormap is not None:
                _colormap_lut(p.colormap)

        self.frames = frames
        self.panels = list(panels)
        self.frame_label = frame_label
        self.colormap = colormap
        self.vmin = vmin
        self.vmax = vmax
        self.symmetric = (
            symmetric
            if symmetric is not None
            else (isinstance(colormap, str) and colormap in DIVERGING)
        )
        self.scale = scale
        self.shared_color_range = shared_color_range
        self.extent = [float(v) for v in extent]
        self.periodic = bool(periodic)
        self.quantization = quantization
        self.num_columns = int(num_columns) if num_columns is not None else len(panels)
        self.initial_frame = int(initial_frame)
        self.fps = float(fps)
        self.trace_height = int(trace_height)
        self.trace_y_label = trace_y_label
        self.trace_y_scale = trace_y_scale
        self.point_sets: List[dict] = []
        self.traces: List[dict] = []

    def add_points(
        self,
        panel: Union[int, Sequence[int]],
        *,
        positions: np.ndarray,
        color: str = "#111111",
        item_colors: Optional[Sequence[str]] = None,
        radius: float = 2.5,
        tail_length: float = 0.0,
        name: str = "",
    ) -> None:
        """
        Draw a set of points over one or more panels.

        Args:
            panel: Index of the panel, or a list of indices (the same points drawn
                over each)
            positions: Array of shape (num_items, num_frames, 2) of x, y in the units
                of `extent`; NaN hides an item at a frame
            color: CSS color of every item (unless item_colors is given)
            item_colors: Optional CSS color of each item
            radius: Point radius in pixels
            tail_length: Length of the tail drawn behind each point, in frame-axis
                units (0: no tail)
            name: Optional name, listed in the viewer's overlay toggles
        """
        panel_list = [panel] if isinstance(panel, (int, np.integer)) else list(panel)
        for p in panel_list:
            if not 0 <= p < len(self.panels):
                raise ValueError(f"no panel {p}")
        positions = np.asarray(positions, dtype=np.float32)
        if positions.ndim != 3 or positions.shape[2] != 2:
            raise ValueError(
                f"positions must have shape (num_items, num_frames, 2), got {positions.shape}"
            )
        if positions.shape[1] != len(self.frames):
            raise ValueError(
                f"positions have {positions.shape[1]} frames; expected {len(self.frames)}"
            )
        if item_colors is not None and len(item_colors) != positions.shape[0]:
            raise ValueError(f"item_colors must have {positions.shape[0]} entries")
        if tail_length < 0:
            raise ValueError("tail_length must be non-negative")
        if self.periodic:
            x0, x1, y0, y1 = self.extent
            positions = positions.copy()
            positions[..., 0] = x0 + np.mod(positions[..., 0] - x0, x1 - x0)
            positions[..., 1] = y0 + np.mod(positions[..., 1] - y0, y1 - y0)
        self.point_sets.append(
            {
                "panels": [int(p) for p in panel_list],
                "positions": positions,
                "color": str(color),
                "item_colors": (
                    [str(c) for c in item_colors] if item_colors is not None else None
                ),
                "radius": float(radius),
                "tail_length": float(tail_length),
                "name": name or f"points {len(self.point_sets) + 1}",
            }
        )

    def add_trace(
        self,
        x: np.ndarray,
        y: np.ndarray,
        *,
        label: str = "",
        color: Optional[str] = None,
        dashed: bool = False,
    ) -> None:
        """
        Add a trace to the strip below the panels.

        Args:
            x: Positions on the frame axis (same units as `frames`; need not match
                the frames)
            y: Values; NaN breaks the line
            label: Legend label
            color: CSS color (default: a categorical palette)
            dashed: Draw dashed
        """
        x = np.asarray(x, dtype=np.float32).ravel()
        y = np.asarray(y, dtype=np.float32).ravel()
        if len(x) != len(y) or len(x) == 0:
            raise ValueError("x and y must have the same, non-zero length")
        self.traces.append(
            {
                "x": x,
                "y": y,
                "label": str(label),
                "color": color or TRACE_COLORS[len(self.traces) % len(TRACE_COLORS)],
                "dashed": bool(dashed),
            }
        )

    def _transform(self, data: np.ndarray, scale: str) -> np.ndarray:
        d = data.astype(np.float64)
        if scale == "log":
            with np.errstate(divide="ignore", invalid="ignore"):
                d = np.where(d > 0, np.log10(d), np.nan)
        return d

    def _range(self, datas: List[np.ndarray], scale: str, vmin, vmax):
        """Color range in transformed units"""
        tr = lambda v: (np.log10(v) if scale == "log" else v) if v is not None else None
        lo, hi = tr(vmin), tr(vmax)
        if lo is None or hi is None:
            finite = np.concatenate([d[np.isfinite(d)].ravel() for d in datas])
            if finite.size == 0:
                finite = np.array([0.0, 1.0])
            if self.symmetric and scale == "linear":
                m = float(np.percentile(np.abs(finite), 99.5)) or 1.0
                lo = -m if lo is None else lo
                hi = m if hi is None else hi
            else:
                lo = float(np.percentile(finite, 0.5)) if lo is None else lo
                hi = float(np.percentile(finite, 99.5)) if hi is None else hi
        if not hi > lo:
            hi = lo + 1.0
        return float(lo), float(hi)

    def write_to_zarr_group(self, group: figpack.Group) -> None:
        super().write_to_zarr_group(group)
        num_frames, ny, nx = self.panels[0].data.shape
        dtype, nan_code = QUANT[self.quantization]

        # color ranges: shared over the panels that use the defaults
        transformed = []
        for p in self.panels:
            transformed.append(self._transform(p.data, p.scale or self.scale))
        shared_idx = [
            i
            for i, p in enumerate(self.panels)
            if self.shared_color_range
            and p.vmin is None
            and p.vmax is None
            and (p.scale or self.scale) == self.scale
        ]
        shared = (
            self._range(
                [transformed[i] for i in shared_idx], self.scale, self.vmin, self.vmax
            )
            if shared_idx
            else None
        )

        group.attrs["frame_label"] = self.frame_label
        group.attrs["num_frames"] = int(num_frames)
        group.attrs["nx"] = int(nx)
        group.attrs["ny"] = int(ny)
        group.attrs["extent"] = self.extent
        group.attrs["periodic"] = self.periodic
        group.attrs["num_columns"] = self.num_columns
        group.attrs["initial_frame"] = self.initial_frame
        group.attrs["fps"] = self.fps
        group.attrs["quant_max"] = int(nan_code - 1)
        group.create_dataset("frames", data=self.frames)

        panels_meta = []
        for i, (p, d) in enumerate(zip(self.panels, transformed)):
            scale = p.scale or self.scale
            if i in shared_idx and shared is not None:
                lo, hi = shared
            else:
                lo, hi = self._range(
                    [d],
                    scale,
                    p.vmin if p.vmin is not None else self.vmin,
                    p.vmax if p.vmax is not None else self.vmax,
                )
            q = np.clip((d - lo) / (hi - lo), 0, 1) * (nan_code - 1)
            q = np.where(np.isfinite(d), np.round(q), nan_code).astype(dtype)
            group.create_dataset(f"field_{i}", data=q, chunks=(1, ny, nx))
            group.create_dataset(
                f"lut_{i}", data=_colormap_lut(p.colormap or self.colormap)
            )
            panels_meta.append(
                {
                    "dataset": f"field_{i}",
                    "lut": f"lut_{i}",
                    "title": p.title,
                    "scale": scale,
                    "range": [lo, hi],
                    "colorbar_label": p.colorbar_label,
                }
            )
        group.attrs["panels"] = panels_meta

        point_meta = []
        for k, ps in enumerate(self.point_sets):
            group.create_dataset(f"points_{k}", data=ps["positions"])
            m = {
                "dataset": f"points_{k}",
                "panels": ps["panels"],
                "num_items": int(ps["positions"].shape[0]),
                "color": ps["color"],
                "radius": ps["radius"],
                "tail_length": ps["tail_length"],
                "name": ps["name"],
            }
            if ps["item_colors"] is not None:
                m["item_colors"] = ps["item_colors"]
            point_meta.append(m)
        group.attrs["point_sets"] = point_meta

        trace_meta = []
        for k, tr in enumerate(self.traces):
            group.create_dataset(
                f"trace_{k}", data=np.stack([tr["x"], tr["y"]], axis=1)
            )
            trace_meta.append(
                {
                    "dataset": f"trace_{k}",
                    "label": tr["label"],
                    "color": tr["color"],
                    "dashed": tr["dashed"],
                }
            )
        group.attrs["traces"] = trace_meta
        group.attrs["trace_height"] = self.trace_height if self.traces else 0
        group.attrs["trace_y_label"] = self.trace_y_label
        group.attrs["trace_y_scale"] = self.trace_y_scale
