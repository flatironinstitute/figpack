"""
Tests for the figure spec schemas of figpack_experimental views

Run from the repository root (after npm run build in this package):
    pytest --no-cov extension_packages/figpack_experimental/tests
"""

import numpy as np
import zarr

from figpack.core._figure_spec import build_figure_spec, get_spec_schemas
from figpack.core.zarr import Group
import figpack_experimental.views as fpj


def _write(view):
    root = zarr.group()
    view.write_to_zarr_group(Group(root))
    return root


def test_schemas_are_registered():
    schemas = get_spec_schemas()
    for name in fpj.__all__:
        if name in ("TrajectoryPanel", "FieldPanel"):  # panels, not views
            continue
        cls = getattr(fpj, name)
        assert schemas[f"experimental.{name}"] is cls.spec_schema


def test_sphere_embedding_props_are_written():
    nlat, nphi = 4, 8
    view = fpj.SphereEmbedding(
        coords=np.random.randn(nlat, nphi, 3),
        fields={"f": np.random.randn(nlat, nphi)},
        cos_theta=np.linspace(0.9, -0.9, nlat),
        colormap="viridis",
        playback_speed=0.5,
        vmin=-1.0,
        vmax=1.0,
    )
    spec = build_figure_spec(_write(view))
    assert spec["props"] == {
        "colormap": "viridis",
        "playback_speed": 0.5,
        "vmin": -1.0,
        "vmax": 1.0,
    }


def test_data_views_have_no_props():
    for name in fpj.__all__:
        if name not in (
            "SphereEmbedding",
            "StackedTraces",
            "LinkedTrajectories",
            "TrajectoryPanel",
            "LinkedCurves",
            "RingRaster",
            "FieldMovie",
            "FieldPanel",
        ):
            assert getattr(fpj, name).spec_schema.props == []
    view = fpj.ClusterLens(np.random.randn(10, 3), np.arange(10) % 2)
    assert build_figure_spec(_write(view)) == {}


def test_stacked_traces_props_are_written():
    view = fpj.StackedTraces(
        start_time_sec=0.0,
        sampling_frequency_hz=100.0,
        data=np.random.randn(500, 3),
        channel_ids=["a", "b", "c"],
        channel_colors=["red", "green", "blue"],
        hide_nav_toolbar=True,
    )
    root = _write(view)
    assert build_figure_spec(root)["props"] == {"hide_nav_toolbar": True}
    assert root.attrs["view_type"] == "experimental.StackedTraces"
    assert root.attrs["channel_colors"] == ["red", "green", "blue"]
    assert list(root.attrs["channel_ids"]) == ["a", "b", "c"]


def test_linked_trajectories_props_are_written():
    rng = np.random.default_rng(0)
    panels = [
        fpj.TrajectoryPanel(
            data=rng.standard_normal((5, 20, 2)), title="a", x_label="x"
        ),
        fpj.TrajectoryPanel(data=rng.standard_normal((5, 20, 2)), equal_aspect=False),
    ]
    view = fpj.LinkedTrajectories(
        times=np.arange(20) * 10.0,
        panels=panels,
        item_labels=list("abcde"),
        item_colors=["red"] * 5,
        time_label="ms",
        tail_length=50,
        highlight_interval=(20, 80),
        num_columns=1,
    )
    root = _write(view)
    assert build_figure_spec(root)["props"] == {
        "time_label": "ms",
        "tail_length": 50.0,
        "num_columns": 1,
        "show_ghost": True,
    }
    assert root.attrs["view_type"] == "experimental.LinkedTrajectories"
    assert root.attrs["highlight_interval"] == [20.0, 80.0]
    assert [p["dataset"] for p in root.attrs["panels"]] == ["panel_0", "panel_1"]
    assert root["panel_1"].shape == (5, 20, 2)


def test_linked_trajectories_rejects_mismatched_panels():
    import pytest

    with pytest.raises(ValueError):
        fpj.LinkedTrajectories(
            times=np.arange(20),
            panels=[
                fpj.TrajectoryPanel(data=np.zeros((5, 20, 2))),
                fpj.TrajectoryPanel(data=np.zeros((4, 20, 2))),
            ],
        )


def test_linked_curves_props_and_data_are_written():
    view = fpj.LinkedCurves(
        item_labels=["a", "b", "c"], item_groups=["g1", "g2", "g1"], num_columns=1
    )
    p0 = view.add_panel(title="first", x_label="x", y_label="y")
    p1 = view.add_panel(x_scale="symlog", symlog_constant=5, x_ticks=[-10, 0, 10])
    view.add_curve(p0, item=0, x=np.arange(4), y=np.arange(4), series="fit")
    view.add_curve(p0, item=2, x=[0, 1], y=[1, 0], style="markers", series="data")
    view.add_curve(p1, item=1, x=[-10, 0, 10], y=[0, 1, 2], dashed=True)
    root = _write(view)
    assert build_figure_spec(root)["props"] == {"num_columns": 1}
    assert root.attrs["view_type"] == "experimental.LinkedCurves"
    assert root.attrs["groups"] == ["g1", "g2"]
    assert root.attrs["item_colors"][0] == root.attrs["item_colors"][2]
    assert root.attrs["item_colors"][0] != root.attrs["item_colors"][1]
    panels = root.attrs["panels"]
    assert panels[0]["series_names"] == ["fit", "data"]
    assert panels[1]["x_scale"] == "symlog"
    assert root["panel_0_xy"].shape == (6, 2)
    assert list(root["panel_0_offsets"][:]) == [0, 4, 6]
    # item, style, dashed, series index
    assert root["panel_0_info"][1].tolist() == [2, 1, 0, 1]
    assert root["panel_1_info"][0].tolist() == [1, 0, 1, 0]


def test_linked_curves_rejects_bad_input():
    import pytest

    view = fpj.LinkedCurves(item_labels=["a"])
    p = view.add_panel()
    with pytest.raises(ValueError):
        view.add_curve(p, item=1, x=[0], y=[0])
    with pytest.raises(ValueError):
        view.add_curve(p, item=0, x=[0, 1], y=[0])
    with pytest.raises(ValueError):
        view.add_curve(p, item=0, x=[0], y=[0], style="bars")
    with pytest.raises(ValueError):
        view.add_panel(x_scale="ln")
    with pytest.raises(ValueError):
        view.add_panel(y_scale="symlog")
    with pytest.raises(ValueError):
        view.add_panel(x_scale="log", x_range=(0, 10))
    with pytest.raises(ValueError):
        view.add_band(p, item=0, x=[0, 1], y_low=[0, 1], y_high=[1])
    with pytest.raises(ValueError):
        view.add_x_span(p, 2, 1)
    with pytest.raises(ValueError):
        view.add_reference_line(p, x=1, y=1)
    with pytest.raises(ValueError):
        view.add_curve(p, item=0, x=[0, 1], y=[0, 1], y_err=[1])


def test_editable_notes_stores_initial_text():
    root = _write(fpj.EditableNotes(initial_text="Hello, notes"))
    assert bytes(root["text"][:]).decode("utf-8") == "Hello, notes"
    assert "text" not in _write(fpj.EditableNotes())
    assert build_figure_spec(root) == {}


def test_ring_raster_props_and_data_are_written():
    view = fpj.RingRaster(
        unit_ids=["a", "b", "c"],
        angles_deg=[0, 120, 240],
        spike_times_sec=[np.array([0.5, 12.0]), np.array([0.1]), np.array([25.0, 3.0])],
        start_time_sec=0.0,
        end_time_sec=30.0,
        flash_sec=0.2,
        zero_angle="north",
    )
    view.add_needle(name="hd", t=np.arange(0, 30, 0.5), angle_deg=np.zeros(60))
    root = _write(view)
    assert build_figure_spec(root)["props"] == {
        "flash_sec": 0.2,
        "playback_speed": 1.0,
        "zero_angle": "north",
    }
    assert root.attrs["view_type"] == "experimental.RingRaster"
    # spikes are merged and sorted by time, with the unit of each
    assert list(root["spike_times"][:]) == [0.1, 0.5, 3.0, 12.0, 25.0]
    assert list(root["spike_units"][:]) == [1, 0, 2, 0, 2]
    # first spike of each 10 s block, and the total at the end
    assert list(root["spike_block_index"][:]) == [0, 3, 4, 5]
    needle = root.attrs["needles"][0]
    assert needle["name"] == "hd" and needle["max_gap_sec"] == 1.0
    assert list(root["needle_0_block_index"][:]) == [0, 20, 40, 60]


def test_ring_raster_rejects_bad_input():
    import pytest

    with pytest.raises(ValueError):
        fpj.RingRaster(unit_ids=["a"], angles_deg=[0, 1], spike_times_sec=[[]])
    view = fpj.RingRaster(unit_ids=["a"], angles_deg=[0], spike_times_sec=[[1.0, 2.0]])
    with pytest.raises(ValueError):
        view.add_needle(name="x", t=[2.0, 1.0], angle_deg=[0, 0])


def test_linked_curves_log_axes_bands_and_annotations_are_written():
    view = fpj.LinkedCurves(item_labels=["a", "b"])
    p0 = view.add_panel(x_scale="log", y_scale="log", x_range=(1, 100))
    p1 = view.add_panel()
    view.add_curve(
        p0, item=0, x=[1, 10, 100], y=[1, 0.1, 0.01], y_err=[0.1, 0.01, 0.001]
    )
    view.add_curve(p0, item=1, x=[1, 100], y=[2, 0.02])
    view.add_band(
        p0, item=1, x=[1, 10, 100], y_low=[1, 0.1, 0.01], y_high=[3, 0.3, 0.03]
    )
    view.add_x_span(p0, 2, 20, label="window")
    view.add_reference_line(p0, y=0.5, label="ref")
    view.add_reference_line(p0, x=5, dashed=False)
    view.add_curve(p1, item=0, x=[0, 1], y=[0, 1])
    root = _write(view)
    m0, m1 = root.attrs["panels"]
    assert m0["x_scale"] == "log" and m0["y_scale"] == "log"
    assert m0["has_yerr"] and m0["has_bands"]
    assert not m1["has_yerr"] and not m1["has_bands"]
    assert m0["x_spans"] == [
        {"x0": 2.0, "x1": 20.0, "label": "window", "color": "#f0a020"}
    ]
    assert [r["orientation"] for r in m0["ref_lines"]] == ["horizontal", "vertical"]
    # errors are aligned with the points, NaN where a curve has none
    yerr = root["panel_0_yerr"][:]
    assert yerr.shape == (5,) and np.isnan(yerr[3:]).all()
    assert np.allclose(yerr[:3], [0.1, 0.01, 0.001])
    assert root["panel_0_band_xyy"].shape == (3, 3)
    assert list(root["panel_0_band_offsets"][:]) == [0, 3]
    assert list(root["panel_0_band_items"][:]) == [1]
    assert "panel_1_yerr" not in root and "panel_1_band_xyy" not in root


def _field_movie(**kw):
    rng = np.random.default_rng(0)
    a = rng.standard_normal((4, 6, 8)).astype(np.float32)
    b = 2 * a
    b[0, 0, 0] = np.nan
    view = fpj.FieldMovie(
        frames=np.arange(4) * 0.5,
        panels=[fpj.FieldPanel(data=a, title="a"), fpj.FieldPanel(data=b, title="b")],
        **kw,
    )
    return view, a, b


def test_field_movie_props_and_data_are_written():
    view, a, b = _field_movie(
        frame_label="t",
        colormap="RdBu_r",
        extent=(0, 8, 0, 6),
        periodic=True,
        num_columns=1,
        fps=10,
    )
    view.add_points([0, 1], positions=np.full((3, 4, 2), 9.0), tail_length=1, name="p")
    view.add_trace(np.arange(4) * 0.5, [1, 2, 3, 4], label="tr")
    root = _write(view)
    assert build_figure_spec(root)["props"] == {
        "frame_label": "t",
        "num_columns": 1,
        "fps": 10.0,
    }
    assert root.attrs["view_type"] == "experimental.FieldMovie"
    assert root["field_0"].shape == (4, 6, 8) and root["field_0"].dtype == np.uint8
    assert root["field_0"].chunks == (1, 6, 8)
    assert root["lut_0"].shape == (256, 3)
    p0, p1 = root.attrs["panels"]
    # a diverging colormap gets a symmetric range shared by both panels
    assert p0["range"] == p1["range"] and p0["range"][0] == -p0["range"][1]
    assert root["field_1"][0, 0, 0] == 255  # NaN code
    # periodic positions are wrapped into the extent
    pts = root["points_0"][:]
    assert np.allclose(pts[..., 0], 1.0) and np.allclose(pts[..., 1], 3.0)
    assert root.attrs["point_sets"][0]["panels"] == [0, 1]
    assert root["trace_0"].shape == (4, 2)
    assert root.attrs["trace_height"] > 0


def test_field_movie_quantization_round_trips_within_a_step():
    view, a, _ = _field_movie(
        vmin=-3, vmax=3, quantization="uint16", shared_color_range=False
    )
    root = _write(view)
    lo, hi = root.attrs["panels"][0]["range"]
    q = root["field_0"][:].astype(float)
    back = lo + q / root.attrs["quant_max"] * (hi - lo)
    inside = np.abs(a) < 3
    assert np.abs(back - a)[inside].max() <= (hi - lo) / root.attrs["quant_max"]


def test_field_movie_log_scale_and_own_range():
    rng = np.random.default_rng(1)
    d = rng.uniform(0.01, 100, (2, 4, 4))
    d[0, 0, 0] = -1  # not drawn on a log scale
    view = fpj.FieldMovie(
        frames=[0, 1],
        panels=[
            fpj.FieldPanel(data=d, scale="log"),
            fpj.FieldPanel(data=d, vmin=0, vmax=50),
        ],
        colormap=["#000000", "#ffffff"],
    )
    root = _write(view)
    p0, p1 = root.attrs["panels"]
    assert p0["scale"] == "log" and p1["range"] == [0.0, 50.0]
    assert root["field_0"][0, 0, 0] == 255
    assert root["lut_0"][0].tolist() == [0, 0, 0] and root["lut_0"][255].tolist() == [
        255,
        255,
        255,
    ]


def test_field_movie_rejects_bad_input():
    import pytest

    with pytest.raises(ValueError):  # frame count mismatch
        fpj.FieldMovie(
            frames=[0, 1, 2], panels=[fpj.FieldPanel(data=np.zeros((2, 4, 4)))]
        )
    with pytest.raises(ValueError):  # panels of different shapes
        fpj.FieldMovie(
            frames=[0, 1],
            panels=[
                fpj.FieldPanel(data=np.zeros((2, 4, 4))),
                fpj.FieldPanel(data=np.zeros((2, 4, 5))),
            ],
        )
    with pytest.raises(ValueError):
        fpj.FieldMovie(frames=[1, 0], panels=[fpj.FieldPanel(data=np.zeros((2, 4, 4)))])
    with pytest.raises(ValueError):
        fpj.FieldMovie(
            frames=[0, 1],
            panels=[fpj.FieldPanel(data=np.zeros((2, 4, 4)))],
            colormap="no-such-map-xyz",
        )
    view, _, _ = _field_movie()
    with pytest.raises(ValueError):
        view.add_points(5, positions=np.zeros((1, 4, 2)))
    with pytest.raises(ValueError):
        view.add_points(0, positions=np.zeros((1, 3, 2)))
