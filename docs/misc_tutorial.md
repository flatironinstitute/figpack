# Miscellaneous Tutorial

This tutorial shows some miscellaneous views in figpack extensions.

## figpack_force_graph

The figpack_force_graph extension provides visualizations of graphs using the [force-graph](https://github.com/vasturiano/force-graph) library.

### Installation

After installing figpack, run:

```bash
figpack extensions install --upgrade figpack_force_graph
```

### Basic Usage

Here we build a random network with five communities, where links are dense within a community and sparse between communities. Node size reflects the number of links, and hovering over a node highlights its neighbors.

```python
import numpy as np
from figpack_force_graph import ForceGraphView

rng = np.random.default_rng(3)
colors = ["#4e79a7", "#f28e2b", "#e15759", "#76b7b2", "#59a14f"]
community = np.repeat(np.arange(5), 10)
same = community[:, None] == community[None, :]
links = np.triu(rng.random(same.shape) < np.where(same, 0.3, 0.01), k=1)
degree = links.sum(axis=0) + links.sum(axis=1)

graph = ForceGraphView(highlight_connected=True)
for i, c in enumerate(community):
    graph.add_node(str(i), name=f"Node {i} (community {c + 1})", val=int(degree[i]), color=colors[c])
for i, j in zip(*np.nonzero(links)):
    graph.add_link(str(i), str(j))

graph.show(title="Force Graph Example", open_in_browser=True)
```

<iframe data-src="./tutorial_force_graph_example/index.html?embedded=1" width="100%" height="500" frameborder="0" loading="lazy"></iframe>

### Node Properties

Each node in the graph can have the following properties:

- `id` (required): Unique identifier for the node
- `name` (optional): Display name shown in tooltips
- `val` (optional): Numeric value affecting node size
- `color` (optional): Color of the node (CSS color string)

### Link Properties

Each link in the graph can have the following properties:

- `source` (required): ID of the source node
- `target` (required): ID of the target node
- `color` (optional): Color of the link (CSS color string)
- `width` (optional): Width of the link line

### View Configuration

The ForceGraphView accepts several configuration options:

- `background_color`: Background color of the graph canvas
- `highlight_connected`: Whether to highlight connected nodes on hover
- `cooldown_ticks`: Number of simulation ticks before stopping
- `enable_node_click`: Enable/disable node click interactions
- `enable_node_hover`: Enable/disable node hover interactions

For more advanced usage and additional configuration options, please refer to the [extension documentation](https://github.com/flatironinstitute/figpack/tree/main/extension_packages/figpack_force_graph).

## figpack_3d

The figpack_3d extension provides interactive 3D visualizations using the [Three.js](https://threejs.org/) library.

### Installation

After installing figpack, run:

```bash
figpack extensions install --upgrade figpack_3d
```

### Basic Usage

The ThreeDView displays a scene made of cubes, spheres and cylinders, each with a position, and optionally a rotation (radians), a scale and a color. Here we use spheres and cylinders to build a short stretch of DNA:

```python
import numpy as np
from figpack_3d import ThreeDView

rng = np.random.default_rng(0)
base_colors = {"A": "#ff6b6b", "T": "#ffd166", "G": "#4dabf7", "C": "#63e6be"}
partner = {"A": "T", "T": "A", "G": "C", "C": "G"}

view = ThreeDView(background_color="#15181c", camera_position=(0, 1.5, 6.5))
for i in range(30):
    angle = i * 2 * np.pi / 10.5  # 10.5 base pairs per turn
    direction = np.array([0, np.cos(angle), np.sin(angle)])
    center = np.array([(i - 14.5) * 0.34, 0, 0])
    base = rng.choice(list("ATGC"))
    for sign, b in [(1, base), (-1, partner[base])]:
        view.add_sphere(position=center + sign * direction, scale=(0.35, 0.35, 0.35), color="#e8e8e8")
        # cylinders point along y by default, so rotate about x to point toward the axis
        view.add_cylinder(position=center + sign * direction / 2, rotation=(angle, 0, 0), scale=(0.15, 1, 0.15), color=base_colors[b])

view.show(title="3D Scene Example", open_in_browser=True)
```

<iframe data-src="./tutorial_3d_scene_example/index.html?embedded=1" width="100%" height="500" frameborder="0" loading="lazy"></iframe>

Drag to rotate the scene and use the mouse wheel to zoom. For more options, see the [extension documentation](https://github.com/flatironinstitute/figpack/tree/main/extension_packages/figpack_3d).

### Mesh View

The MeshView displays a triangle mesh with a scalar value at each vertex, mapped to color. Here we color a torus by its Gaussian curvature, which is positive on the outer side and negative on the inner side:

```python
import numpy as np
from figpack_3d import MeshView

R, r = 2.0, 0.8  # major and minor radius
nu, nv = 120, 48
u, v = np.meshgrid(np.linspace(0, 2 * np.pi, nu, endpoint=False), np.linspace(0, 2 * np.pi, nv, endpoint=False), indexing="ij")
x = (R + r * np.cos(v)) * np.cos(u)
y = (R + r * np.cos(v)) * np.sin(u)
z = r * np.sin(v)
vertices = np.stack([x, y, z], axis=-1).reshape(-1, 3)
curvature = (np.cos(v) / (r * (R + r * np.cos(v)))).ravel()

# two triangles per grid cell, wrapping around in both directions
i, j = np.meshgrid(np.arange(nu), np.arange(nv), indexing="ij")
a, b = i * nv + j, (i + 1) % nu * nv + j
c, d = (i + 1) % nu * nv + (j + 1) % nv, i * nv + (j + 1) % nv
faces = np.concatenate([np.stack([a, b, c], axis=-1), np.stack([a, c, d], axis=-1)]).reshape(-1, 3)

view = MeshView(vertices=vertices, faces=faces, scalars=curvature, colormap="jet", camera_position=(0, -4.5, 3.5))
view.show(title="Mesh View Example", open_in_browser=True)
```

<iframe data-src="./tutorial_3d_mesh_example/index.html?embedded=1" width="100%" height="500" frameborder="0" loading="lazy"></iframe>

A larger example, with a mesh built from a sphere, is in [extension_packages/figpack_3d/examples/sphere_mesh_example.py](https://github.com/flatironinstitute/figpack/tree/main/extension_packages/figpack_3d/examples/sphere_mesh_example.py).

## figpack_franklab

The figpack_franklab extension provides Frank Lab specific neuroscience visualization tools, including track animation for animal navigation experiments.

### Installation

After installing figpack, run:

```bash
figpack extensions install --upgrade figpack_franklab
```

### Track Animation

The Track Animation view shows an animal's position and head direction on a binned track, together with a value for each spatial bin that changes from frame to frame (for example, a position decoded from neural activity). Here an animal runs laps on a circular track at a varying speed, and the decoded position sweeps back and forth around the true position:

```python
import numpy as np
import figpack_franklab.views as fv

fs = 30.0  # frames per second
t = np.arange(0, 60, 1 / fs)
angle = np.cumsum(0.4 + 0.6 * np.sin(2 * np.pi * t / 20) ** 2) / fs
x, y = 50 + 35 * np.cos(angle), 50 + 35 * np.sin(angle)

# 4 cm bins on a 100 cm square; the track is every bin within 6 cm of the circle
bin_size, n_bins = 4.0, 25
cx, cy = np.meshgrid((np.arange(n_bins) + 0.5) * bin_size, (np.arange(n_bins) + 0.5) * bin_size)
on_track = (np.abs(np.hypot(cx - 50, cy - 50) - 35) < 6).ravel()
iy, ix = np.unravel_index(np.nonzero(on_track)[0], cx.shape)

# per-frame values for the bins (bin index = iy * n_bins + ix), stored sparsely
decoded = angle + 0.15 + 0.25 * np.sin(2 * np.pi * 1.2 * t)
dist2 = (cx.ravel() - 50 - 35 * np.cos(decoded)[:, None]) ** 2 + (cy.ravel() - 50 - 35 * np.sin(decoded)[:, None]) ** 2
prob = np.exp(-dist2 / (2 * 6**2)) * on_track
frame, location = np.nonzero(prob > 0.02)

view = fv.TrackAnimation(
    positions=np.array([x, y], dtype=np.float32),
    head_direction=(angle + np.pi / 2).astype(np.float32),
    timestamps=t,
    sampling_frequency_hz=fs,
    timestamp_start=0.0,
    total_recording_frame_length=len(t),
    frame_bounds=np.bincount(frame, minlength=len(t)).astype(np.int32),  # number of entries per frame
    locations=location.astype(np.int32),
    values=prob[frame, location].astype(np.float32),
    xmin=0.0, xmax=100.0, ymin=0.0, ymax=100.0,
    xcount=n_bins, ycount=n_bins, bin_width=bin_size, bin_height=bin_size,
    track_bin_corners=np.concatenate([ix, iy]).astype(np.float32) * bin_size,  # lower-left corners, all x then all y
    track_bin_width=bin_size, track_bin_height=bin_size,
)
view.show(title="Track Animation Example", open_in_browser=True)
```

<iframe data-src="./tutorial_track_animation_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

The track bins are drawn in the lowest color of the selected colormap, and the per-frame values are drawn on top of them. The controls below the plot play the animation (at 0.05x to 50x speed) and adjust the brightness and colormap.

## figpack_experimental

Some other miscellaneous views are provided in the figpack_experimental extension, including editable notes and lossy video display.

### Installation
After installing figpack, run:

```bash
figpack extensions install --upgrade figpack_experimental
```

### Lossy Video View

The LossyVideo view displays a sequence of RGB frames, given as a uint8 array of shape (frames, height, width, 3), compressed as MP4. Here we render the interference pattern of waves from two point sources:

```python
import numpy as np
import figpack_experimental.views as fpj

n, fps = 320, 30
yy, xx = np.mgrid[0:n, 0:n] / n
r1 = np.hypot(xx - 0.4, yy - 0.5)
r2 = np.hypot(xx - 0.6, yy - 0.5)

frames = []
for t in np.arange(0, 8, 1 / fps):
    h = np.cos(80 * r1 - 2 * np.pi * t) / np.sqrt(r1 + 0.05) + np.cos(80 * r2 - 2 * np.pi * t) / np.sqrt(r2 + 0.05)
    v = np.clip(h / 8 + 0.5, 0, 1)[:, :, None]
    frames.append(255 * (v * np.array([1.0, 0.75, 0.3]) + (1 - v) * np.array([0.05, 0.1, 0.3])))
data = np.array(frames, dtype=np.uint8)

v = fpj.LossyVideo(data=data, fps=fps)
v.show(title="Wave Interference", open_in_browser=True)
```

<iframe data-src="./tutorial_lossy_video_example/index.html?embedded=1" width="100%" height="500" frameborder="0" loading="lazy"></iframe>

To synchronize a video with the other time-based views in a figure, give it a start time. Frame i is then shown at time `start_time_sec + i / sampling_frequency_hz`, where `sampling_frequency_hz` defaults to `fps` and only needs to be given when the frames were sampled at a different rate than the playback rate. Moving the time in another view moves the video, and playing the video moves the time cursor in the other views. Here a video of a pendulum is shown next to a graph of its angle:

```python
import numpy as np
import figpack.views as vv
import figpack_experimental.views as fpj

fps, n = 30, 240
t = np.arange(0, 12, 1 / fps)
theta = 0.9 * np.exp(-t / 10) * np.cos(2 * np.pi * t / 2.2)  # angle of a damped pendulum (radians)

yy, xx = np.mgrid[0:n, 0:n]
data = np.full((len(t), n, n, 3), 245, dtype=np.uint8)
for i, a in enumerate(theta):
    bob_x, bob_y = n / 2 + 150 * np.sin(a), 30 + 150 * np.cos(a)
    for f in np.linspace(0, 1, 300):  # the rod, from the pivot to the bob
        r, c = int(30 + f * (bob_y - 30)), int(n / 2 + f * (bob_x - n / 2))
        data[i, r:r + 2, c:c + 2] = 60
    data[i][np.hypot(xx - bob_x, yy - bob_y) < 12] = (200, 60, 50)

video = fpj.LossyVideo(data=data, fps=fps, start_time_sec=0.0)
graph = vv.TimeseriesGraph(y_label="Angle (rad)")
graph.add_line_series(name="angle", t=t.astype(np.float32), y=theta.astype(np.float32), color="#c83c32")

view = vv.Box(direction="horizontal", items=[vv.LayoutItem(video, title="Pendulum"), vv.LayoutItem(graph, title="Angle")])
view.show(title="Synchronized Video", open_in_browser=True)
```

<iframe data-src="./tutorial_lossy_video_sync_example/index.html?embedded=1" width="100%" height="450" frameborder="0" loading="lazy"></iframe>

### fMRI BOLD View

The FmriBold view displays fMRI BOLD data from a NIfTI file, one slice at a time. Click a voxel to show its time series.

```python
import figpack_experimental.views as jv

url = "https://s3.amazonaws.com/openneuro.org/ds006661/sub-001/func/sub-001_task-main_run-01_bold.nii.gz"

v = jv.FmriBold.from_nii(url)
v.show(title="fMRI BOLD Example", open_in_browser=True)
```

<iframe data-src="./tutorial_fmri_bold_example/index.html?embedded=1" width="100%" height="800" frameborder="0" loading="lazy"></iframe>

### MultiChannelIntervals View

The MultiChannelIntervals view shows a multi-channel signal in a window around each of a set of intervals, one interval at a time, such as the response of an electrode array to repeated stimuli. Here each of 80 stimuli evokes a damped oscillation that reaches the deeper channels of a 24-channel probe slightly later:

```python
import numpy as np
from figpack_experimental.views import MultiChannelIntervals

rng = np.random.default_rng(0)
fs = 1000.0
n_trials, n_channels = 80, 24
stim_times = 2.0 + 3.0 * np.arange(n_trials) + rng.uniform(0, 1, n_trials)
tt = np.arange(-0.1, 0.3, 1 / fs)  # window around each stimulus

s = tt[:, None] - (0.02 + 0.003 * np.arange(n_channels))  # time since the response arrived
response = np.where(s > 0, np.sin(2 * np.pi * 25 * s) * np.exp(-s / 0.05), 0)
gain = rng.uniform(0.5, 1.5, (n_trials, 1, 1))
data = gain * response + 0.15 * rng.standard_normal((n_trials, len(tt), n_channels))

view = MultiChannelIntervals(
    sampling_frequency_hz=fs,
    data=data,
    channel_ids=[f"ch{i}" for i in range(n_channels)],
    window_start_times_sec=stim_times - 0.1,
    interval_start_times_sec=stim_times,
    interval_end_times_sec=stim_times + 0.15,
)
view.show(title="Multi-Channel Intervals Example", open_in_browser=True)
```

<iframe data-src="./tutorial_multi_channel_intervals_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

The data array has shape (intervals, timepoints, channels). Use the arrow buttons, or click in the timeline at the bottom, to step through the intervals; the highlighted region marks the interval within its window.

### LinearDecode View

The LinearDecode view shows a probability distribution over positions on a linear track as a function of time, such as a position decoded from place cell activity, optionally with the observed position overlaid. Here an animal runs back and forth on a 200 cm track, and the decoded distribution follows it with a slowly varying error:

```python
import numpy as np
from figpack_experimental.views import LinearDecode

rng = np.random.default_rng(0)
fs = 50.0
t = np.arange(0, 60, 1 / fs)
position = 100 - 90 * np.cos(2 * np.pi * t / 12 + np.sin(2 * np.pi * t / 37))  # cm
grid = np.arange(1, 200, 2.0)  # centers of the position bins

error = np.convolve(rng.normal(0, 60, len(t)), np.ones(25) / 25, mode="same")
decoded = np.clip(position + error, 10, 190)
posterior = np.exp(-((grid - decoded[:, None]) ** 2) / (2 * 10**2))
posterior /= posterior.sum(axis=1, keepdims=True)

view = LinearDecode(
    start_time_sec=0.0,
    sampling_frequency_hz=fs,
    data=posterior.astype(np.float32),  # shape (timepoints, positions)
    position_grid=grid.astype(np.float32),
    observed_positions=position.astype(np.float32),
)
view.show(title="Linear Decode Example", open_in_browser=True)
```

<iframe data-src="./tutorial_linear_decode_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

The observed position is drawn as a white line, and gaps (NaN values) are left blank. Scroll and zoom in time as in a TimeseriesGraph, and use the brightness slider to adjust the color scale.

### ClusterLens View

The ClusterLens view explores high-dimensional data using UMAP dimensionality reduction, computed in the browser so that the parameters can be adjusted interactively. Here the points lie along four curved branches that meet at a common point in 20 dimensions, roughly as cells might along branching developmental trajectories:

```python
import numpy as np
from figpack_experimental.views import ClusterLens

rng = np.random.default_rng(0)
ends = rng.normal(0, 2, (4, 20))  # end point of each branch
bends = rng.normal(0, 2, (4, 20))
data, labels = [], []
for k in range(4):
    s = rng.uniform(0, 1, (400, 1))  # distance along the branch
    data.append(s * ends[k] + s * (1 - s) * bends[k] + rng.normal(0, 0.3, (400, 20)))
    labels.append(np.full(400, k))

view = ClusterLens(data=np.concatenate(data).astype(np.float32), cluster_labels=np.concatenate(labels))
view.show(title="ClusterLens Example", open_in_browser=True)
```

<iframe data-src="./tutorial_cluster_lens_example/index.html?embedded=1" width="100%" height="900" frameborder="0" loading="lazy"></iframe>

Interactive features:
- **Pan/Zoom**: Drag to pan, scroll to zoom
- **Selection tools**: Rectangle (▢) and Lasso (⊚) selection with modifier keys (Shift: add, Alt: remove)
- **Create Plot**: Generate new windows from selected points for deeper exploration
- **UMAP parameters**: Adjust `n_neighbors`, `min_dist`, and `spread` per plot

### Sphere Embedding View

The SphereEmbedding view displays a sphere embedded into a new geometry in R^3, rendered as a rotatable 3D surface with one or more scalar fields shown as heatmaps. The spherical grid follows the [shtns](https://nschaeff.bitbucket.io/shtns/) conventions: spatial arrays have shape `(nlat, nphi)`, the latitudinal grid is given as `cos(theta)` (e.g. `sh.cos_theta`, Gauss nodes with poles not included), and phi is equally spaced starting at 0. The geometry and the fields may optionally vary over time.

```python
import numpy as np
from figpack_experimental.views import SphereEmbedding

nlat, nphi, num_times = 64, 128, 60

# Gauss-Legendre latitudinal grid, north pole first
# (matches the shtns default grid; with shtns, use sh.cos_theta instead)
cos_theta = np.polynomial.legendre.leggauss(nlat)[0][::-1]
phi = 2 * np.pi * np.arange(nphi) / nphi

theta_grid, phi_grid = np.meshgrid(np.arccos(cos_theta), phi, indexing="ij")
times = np.arange(num_times) * 0.1  # seconds

# Time-varying scalar field: a rotating pattern
t = times[:, None, None]
field = (
    np.sin(3 * theta_grid) * np.cos(4 * phi_grid - 6 * np.pi * t / times[-1])
    + 0.5 * np.cos(5 * theta_grid)
).astype(np.float32)

# Time-varying geometry: radial displacement proportional to the field,
# with a breathing amplitude
amplitude = 0.12 + 0.06 * np.sin(2 * np.pi * t / times[-1])
r = 1.0 + amplitude * field
coords = np.stack(
    [
        r * np.sin(theta_grid) * np.cos(phi_grid),
        r * np.sin(theta_grid) * np.sin(phi_grid),
        r * np.cos(theta_grid),
    ],
    axis=-1,
).astype(np.float32)

# A static field for comparison
static_field = (np.cos(theta_grid) ** 2).astype(np.float32)

view = SphereEmbedding(
    coords=coords,
    fields={"rotating pattern": field, "cos^2(theta)": static_field},
    cos_theta=cos_theta,
    phi=phi,
    times=times,
    colormap="jet",       # jet, viridis, plasma, inferno, coolwarm, grayscale
    playback_speed=0.5,   # initial playback speed multiplier
    # vmin=..., vmax=...  # initial color range; defaults to the data range
)
view.show(title="Sphere Embedding Example", open_in_browser=True)
```

<iframe data-src="./tutorial_sphere_embedding_example/index.html?embedded=1" width="100%" height="700" frameborder="0" loading="lazy"></iframe>

For a static figure, omit `times` and pass `coords` with shape `(nlat, nphi, 3)` and fields with shape `(nlat, nphi)`. Static and time-varying fields may be mixed; a field is time-varying when it has a leading time dimension `(num_times, nlat, nphi)`.

Interactive features:
- **Orbit controls**: Drag to rotate, scroll to zoom, right-drag to pan
- **Sphere ⟷ Embedded slider**: Morph ("pull back") between the embedded geometry and the original sphere
- **Field selector**: Choose which field to display as a heatmap, or `(none)` for a plain surface
- **Colormap and range**: Several colormaps; color range taken from the global field min/max, computed per-frame, or set manually with the two range sliders
- **Wireframe** overlay and **Reset view**
- **Playback** (when a time dimension is present): play/pause, back-to-start, frame stepping, speed selection, and a time slider, synchronized with other time-based views in the same figure

The controls reflow onto multiple rows at narrow widths, so the view remains usable on small screens.

### StackedTraces View

When many channels are plotted at once, each trace gets only a small part of the height, and the channels of interest are often scattered through the stack. The StackedTraces view shows a multi-channel signal sampled at a uniform rate, stacked vertically, with a channel list for showing and hiding channels in the viewer. Unlike a TimeseriesGraph with offsets added to each series, the view computes the offsets itself, so the shown channels are restacked to fill the height. As in MultiChannelTimeseries, the data are stored at several downsampling levels, so long recordings can be browsed.

Here 64 bipolar LFP channels from four shanks contain discharges that appear only on channels 6 to 9 of each shank. A second panel marks the discharges and shares the time axis:

```python
import numpy as np
import figpack.views as fv
from figpack_experimental.views import StackedTraces

rng = np.random.default_rng(0)
fs = 500.0
n = int(60 * fs)  # 60 seconds
names = [f"S{shank} ch{pair:02d}" for shank in range(1, 5) for pair in range(16)]

# smoothed noise on every channel
noise = rng.standard_normal((n, len(names)))
kernel = np.hanning(15) / np.hanning(15).sum()
data = np.apply_along_axis(lambda x: np.convolve(x, kernel, mode="same"), 0, noise)
data = 50 * data / data.std()

# discharges on channels 6 to 9 of each shank
event_times = np.sort(rng.uniform(1, 59, 20))
tt = np.arange(-0.15, 0.15, 1 / fs)
wave = -1000 * np.exp(-((tt / 0.01) ** 2)) + 300 * np.exp(-(((tt - 0.05) / 0.04) ** 2))
involved = [j for j, name in enumerate(names) if 6 <= int(name[-2:]) <= 9]
for te in event_times:
    i0 = int((te + tt[0]) * fs)
    data[i0 : i0 + len(wave), involved] += wave[:, None] * rng.uniform(0.5, 1.2, len(involved))

lfp = StackedTraces(
    start_time_sec=0.0,
    sampling_frequency_hz=fs,
    data=data.astype(np.float32),  # shape (timepoints, channels), without offsets
    channel_ids=names,
    channel_colors=["blue" if 6 <= int(name[-2:]) <= 9 else "purple" for name in names],
)

events = fv.TimeseriesGraph()
events.add_interval_series(
    name="discharges", t_start=event_times - 0.1, t_end=event_times + 0.1, color="green"
)

view = fv.Box(
    direction="vertical",
    items=[fv.LayoutItem(lfp, stretch=5), fv.LayoutItem(events, stretch=1)],
)
view.show(title="Stacked Traces Example", open_in_browser=True)
```

<iframe data-src="./tutorial_stacked_traces_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

Channel 0 is drawn at the bottom. To show or hide channels, click "Show channel list" in the toolbar below the traces:

- **Checkboxes** turn individual channels on and off. Shift-click a checkbox to apply the same change to every channel between it and the previously clicked one.
- **The text box** highlights the channels whose names match. Terms separated by spaces must all appear in the name, and commas separate alternatives, so `S1 ch0, S3` highlights channels 0 to 9 of shank 1 and all of shank 3. "View only these" then shows only the highlighted channels, while "Show these" and "Hide these" add or remove them. With the box empty, the buttons show or hide all channels.
- **Hovering** over a trace or a row of the list draws that trace in black and shows its name.

The spacing between traces is set with the − and + buttons, in multiples of half the median 10th to 90th percentile range of the channels. Hidden channels are not saved with the figure, so they reset when the page is reloaded.

### LinkedTrajectories View

Some results are best seen as many trajectories in a plane: the population activity of each experimental condition projected onto two dimensions, or a dynamical system started from many initial states. With dozens of overlapping curves it is hard to follow any one of them, and often the same items also have a second representation (the movement made in each condition, say) that one would like to compare curve by curve. The LinkedTrajectories view draws the same set of items as 2D trajectories in one or more panels that share a time axis. A time slider, with playback, moves a marker along every trajectory and draws a tail behind it, and hovering over a curve highlights that item in every panel.

Here 24 damped pendulums are released from rest at angles between -170 and +170 degrees. The left panel follows each one in phase space, and the right panel shows the position of its bob:

```python
import numpy as np
from figpack_experimental.views import LinkedTrajectories, TrajectoryPanel

# damped pendulums, integrated with small steps and sampled every 50 ms
theta = np.radians(np.linspace(-170, 170, 24))
omega = np.zeros_like(theta)
dt, samples = 0.001, []
for step in range(10001):
    if step % 50 == 0:
        samples.append(np.stack([theta, omega], axis=-1))
    omega = omega + dt * (-9.81 * np.sin(theta) - 0.15 * omega)
    theta = theta + dt * omega
phase = np.stack(samples, axis=1)  # shape (items, times, 2)
times = np.arange(phase.shape[1]) * 0.05
bob = np.stack([np.sin(phase[..., 0]), -np.cos(phase[..., 0])], axis=-1)
angles = np.degrees(phase[:, 0, 0])

view = LinkedTrajectories(
    times=times,
    panels=[
        TrajectoryPanel(
            data=phase,
            title="Phase space",
            x_label="angle (rad)",
            y_label="angular velocity (rad/s)",
            equal_aspect=False,
        ),
        TrajectoryPanel(data=bob, title="Bob position", x_label="x (m)", y_label="y (m)"),
    ],
    item_labels=[f"released at {a:+.0f} deg" for a in angles],
    item_colors=[f"hsl({h:.0f}, 70%, 45%)" for h in np.linspace(0, 300, len(angles))],
    time_label="s",
    tail_length=1.0,
    initial_time=2.0,
)
view.show(title="Linked Trajectories Example", open_in_browser=True)
```

<iframe data-src="./tutorial_linked_trajectories_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

Each panel holds an array of shape (items, times, 2); NaN marks a missing sample. Every panel uses the same time axis, so data sampled at different rates need to be resampled to it. In the viewer:

- **The time slider** sets the time, and play runs through the whole axis in about five seconds at 1x. `highlight_interval` shades part of the axis, for example the window an analysis was fitted on.
- **Hovering** over a curve highlights that item in every panel and shows its label. Click to select it, and shift-click to add more; the selection is listed below the slider.
- **Tail** sets how much of each trajectory is drawn behind the marker ("from start" draws all of it up to the current time), and **full paths** draws every trajectory faintly in full.

`equal_aspect` (default true) gives both axes of a panel the same scale, so that circles look like circles. With more than two or three panels, `num_columns` arranges them in a grid. A figure made with this view, comparing the rotations of neural population activity during reaching with control populations, is in [this report](https://github.com/magland/encore-reports/tree/main/papers/churchland-2012).

### LinkedCurves View

When many subjects (animals, participants, units) are each summarized by several curves, such as a learning curve and a final psychometric or tuning curve, the curves of one subject are spread over separate plots and are hard to match up. The LinkedCurves view draws items as curves in several panels, each panel with its own axes, and links them by item: hovering over a curve highlights that item in every panel. Unlike LinkedTrajectories, the panels do not share a time axis, and an item can have several curves in a panel (for example a fit and the data it was fitted to). Items can be grouped, and a legend above the panels shows, hides and highlights each group.

Here 30 simulated observers in three groups learn a detection task. The left panel shows each observer's percent correct per session, and the right panel its final psychometric curve, fitted curve and data, against signed contrast on a symlog axis:

```python
import numpy as np
from figpack_experimental.views import LinkedCurves

rng = np.random.default_rng(1)
groups = ["Group A", "Group B", "Group C"]
contrasts = np.array([-100, -25, -12.5, -6.25, 0, 6.25, 12.5, 25, 100])
u = np.linspace(-1, 1, 101)
xs = np.sign(u) * 100 ** np.abs(u)  # a grid that is dense near zero

labels = [f"observer {i + 1}" for i in range(30)]
view = LinkedCurves(item_labels=labels, item_groups=[groups[i % 3] for i in range(30)], num_columns=2)
p_learn = view.add_panel(title="Learning", x_label="session", y_label="% correct",
                         y_range=(40, 100))
p_psych = view.add_panel(title="Final psychometric curve", x_label="signed contrast (%)",
                         y_label="% rightward choices", y_range=(-2, 102), x_scale="symlog",
                         symlog_constant=5, x_ticks=[-100, -25, -6.25, 0, 6.25, 25, 100])
for i in range(30):
    rate = rng.uniform(0.05, 0.3) * (1.5 if i % 3 == 0 else 1.0)
    sessions = np.arange(1, 41)
    perf = 50 + 45 * (1 - np.exp(-rate * sessions)) + rng.normal(0, 4, len(sessions))
    bias, threshold, lapse = rng.normal(0, 5), rng.uniform(8, 20), rng.uniform(0.02, 0.12)
    curve = lambda c: 100 * (lapse + (1 - 2 * lapse) * (np.tanh((c - bias) / threshold) + 1) / 2)
    view.add_curve(p_learn, item=i, x=sessions, y=np.clip(perf, 0, 100))
    view.add_curve(p_psych, item=i, x=xs, y=curve(xs), series="fit")
    view.add_curve(p_psych, item=i, x=contrasts, y=curve(contrasts) + rng.normal(0, 4, 9),
                   style="markers", marker_size=2.5, series="data")

view.show(title="Linked Curves Example", open_in_browser=True)
```

<iframe data-src="./tutorial_linked_curves_example/index.html?embedded=1" width="100%" height="550" frameborder="0" loading="lazy"></iframe>

`add_panel` returns the panel's index and sets its title, axis labels and optional axis ranges and x ticks. `x_scale="symlog"` maps x to sign(x) log10(1 + |x| / `symlog_constant`), which spreads out values near zero. `add_curve` adds one curve of one item to a panel, with `style` "line", "markers" or "line+markers", an optional dashed line, and an optional `series` name; a panel whose curves have named series shows a small legend, placed with `legend_position`. In the viewer:

- **Hovering** over a curve highlights that item in every panel and shows its label. Click to select it, and shift-click to add more; the selection is listed below the panels.
- **The group legend** hides a group when clicked and shows only that group when shift-clicked. Hovering over a group highlights all of its items.

Groups are colored from a categorical palette in the order they first appear, or with `group_colors`; `item_colors` overrides both. With many items, the curves that are not highlighted are drawn fainter. A figure made with this view, showing the learning and psychometric curves of 136 mice in seven laboratories, is in [this report](https://github.com/magland/encore-reports/tree/main/papers/ibl-2021).

Scaling laws are read on logarithmic axes, usually from many realizations of the same quantity, with a mean, an error and the range a slope is fitted over. Panels take `x_scale="log"` and `y_scale="log"`; `add_curve` takes `y_err` for error bars, `add_band` fills a band of an item between two curves (such as the mean plus and minus one standard error), `add_x_span` shades an interval of x, and `add_reference_line` draws a horizontal or vertical line. Here two simulated runs have eight power spectra each:

```python
import numpy as np
from figpack_experimental.views import LinkedCurves

rng = np.random.default_rng(2)
k = np.logspace(0, 2.5, 40)
runs = {"run A": -5 / 3, "run B": -2.0}
labels, groups, spectra = [], [], []
for run, slope in runs.items():
    for i in range(8):
        spectra.append(k**slope * np.exp(-((k / 200) ** 2)) * np.exp(rng.normal(0, 0.15, len(k))))
        labels.append(f"{run}, realization {i + 1}")
        groups.append(run)
spectra = np.array(spectra)

view = LinkedCurves(item_labels=labels + [f"{run}, mean" for run in runs],
                    item_groups=groups + list(runs), num_columns=2)
p_spec = view.add_panel(title="Spectra", x_label="k", y_label="E(k)", x_scale="log", y_scale="log")
p_comp = view.add_panel(title="Compensated means", x_label="k", y_label="k^(5/3) E(k)",
                        x_scale="log", y_scale="log")
for p in (p_spec, p_comp):
    view.add_x_span(p, 3, 30, label="fit range")
for i, E in enumerate(spectra):
    view.add_curve(p_spec, item=i, x=k, y=E)
for m in range(len(runs)):
    sel = spectra[8 * m : 8 * m + 8]
    mean, se = sel.mean(0), sel.std(0, ddof=1) / np.sqrt(len(sel))
    item = len(spectra) + m
    view.add_band(p_spec, item=item, x=k, y_low=mean - se, y_high=mean + se)
    view.add_curve(p_spec, item=item, x=k, y=mean, series="mean")
    view.add_curve(p_comp, item=item, x=k, y=k ** (5 / 3) * mean, y_err=k ** (5 / 3) * se,
                   style="line+markers")
view.add_reference_line(p_comp, y=1, label="Kolmogorov")

view.show(title="Linked Curves Log Axes Example", open_in_browser=True)
```

<iframe data-src="./tutorial_linked_curves_log_example/index.html?embedded=1" width="100%" height="550" frameborder="0" loading="lazy"></iframe>

A band belongs to an item like a curve: it is drawn behind the curves in the item's color, hidden with its group, and drawn darker when the item is highlighted. On a log axis, values that are zero or negative are not drawn, and the lower edge of a band or an error bar that reaches below zero is drawn to the bottom of the panel. Log axes are labeled at powers of ten, with 2 and 5 between them when the panel has room.

### RingRaster View

Some neurons are tuned to an angle: head-direction cells fire when the head points in one direction, and cells of the visual cortex prefer one orientation. A raster sorted by preferred angle shows their activity as stripes, but it is easier to see the population at one moment when the cells are placed on a circle at their preferred angles. The RingRaster view draws each unit as a dot on a ring that flashes when the unit spikes, at the current time of the figure's shared time axis. Clicking a time in a timeline view moves the ring there, and the ring's playback controls move the time in every view. Needles can show angle series at the same moment, such as a tracked or a decoded direction.

Here 16 simulated head-direction cells follow a direction that wanders slowly for the first minute and, as in sleep, twice as fast and without a tracked head for the second:

```python
import numpy as np
import figpack.views as vv
from figpack_experimental.views import RingRaster

rng = np.random.default_rng(0)
dt, T = 0.01, 120.0
t = np.arange(0, T, dt)
speed = np.where(t < 60, 1.0, 2.0)  # s.d. of the random walk, radians per root second
theta = np.cumsum(rng.normal(0, 1, len(t)) * speed * np.sqrt(dt)) % (2 * np.pi)

prefs = np.arange(16) * 360 / 16
spikes = []
for p in np.radians(prefs):
    rate = 1 + 40 * np.exp(3 * (np.cos(theta - p) - 1))  # Hz
    spikes.append(t[rng.random(len(t)) < rate * dt] + rng.uniform(0, dt))

ring = RingRaster(unit_ids=[f"cell {i}" for i in range(16)], angles_deg=prefs,
                  spike_times_sec=spikes, start_time_sec=0, end_time_sec=T)
awake = t < 60
ring.add_needle(name="head direction", t=t[awake], angle_deg=np.degrees(theta[awake]))

graph = vv.TimeseriesGraph(y_label="direction (deg)", y_range=[0, 360])
graph.add_marker_series(name="direction", t=t[::5], y=np.degrees(theta[::5]), radius=1.5)
view = vv.Box(direction="horizontal", items=[
    vv.LayoutItem(ring, max_size=420, title="Cells at their preferred directions"),
    vv.LayoutItem(graph, title="Direction (click to set the time)"),
])
view.show(title="Ring Raster Example", open_in_browser=True)
```

<iframe data-src="./tutorial_ring_raster_example/index.html?embedded=1" width="100%" height="450" frameborder="0" loading="lazy"></iframe>

Units whose angles are close are moved to inner rings so that their dots do not overlap; hovering over a dot shows its label and angle. A spike's flash decays with time constant `flash_sec` (default 0.1 s), and `zero_angle` puts 0 degrees at the east (default) or the north, with angles increasing counterclockwise. `add_needle` adds an angle series with its own color; the needle is hidden when no sample lies within `max_gap_sec` of the current time, and its legend entry is grayed. In the viewer:

- **Play** advances the shared time at the chosen speed (0.1x to 10x), and **-1 s** and **+1 s** step it. If the timeline shows far more than about 30 s of playback, Play first zooms it around the current time, so that the other views move visibly.
- **Clicking a time** in a timeline view (a raster, a time series graph) shows the ring at that moment.

Spikes and needle samples are stored sorted by time with an index of time blocks (`block_sec`, default 10 s), and the viewer loads only the blocks near the current time, so a recording of many hours opens without loading all of its spikes. A figure made with this view, showing head-direction cells of the mouse thalamus and post-subiculum through waking and sleep, is in [this report](https://github.com/magland/encore-reports/tree/main/papers/peyrache-2015).

### FieldMovie View

Simulations of flows, waves and reaction-diffusion systems produce scalar fields on a grid that change in time, and they are often run in pairs: two parameter values, or an experiment and its control, on the same random numbers. A movie shows one realization at one speed, and the colors cannot be read back as numbers. The FieldMovie view draws several 2D scalar fields side by side at a shared frame, with a slider and playback. Hovering over a point shows a crosshair at that point in every panel and reads out every panel's value there. Points such as tracers can be drawn over the fields with tails, and traces can be drawn in a strip below the panels, with a cursor at the current frame. The frame axis is usually time, but it can be any parameter the fields were computed for, such as a strain or a wavenumber.

Here a smooth random scalar is carried by a uniform flow on a periodic square, at two diffusivities, with tracers carried by the same flow:

```python
import numpy as np
from figpack_experimental.views import FieldMovie, FieldPanel

n, L = 128, 2 * np.pi
rng = np.random.default_rng(0)
k = np.fft.fftfreq(n, d=L / n) * 2 * np.pi
KX, KY = np.meshgrid(k, k)  # x along columns, y along rows
k2 = KX**2 + KY**2
phi0_hat = np.fft.fft2(rng.normal(size=(n, n))) * np.exp(-k2 / 8)  # smooth random blobs
U = np.array([0.6, 0.25])  # uniform flow
times = np.linspace(0, 10, 101)

fields, variances = [], []
for kappa in (0.002, 0.02):
    # exact solution: phi_hat(k, t) = phi0_hat(k) exp(-kappa k^2 t - i k.U t)
    f = np.array([np.fft.ifft2(phi0_hat * np.exp(-kappa * k2 * t - 1j * (KX * U[0] + KY * U[1]) * t)).real
                  for t in times], dtype=np.float32)
    fields.append(f / f[0].std())
    variances.append(fields[-1].var(axis=(1, 2)))

# tracers carried by the flow; the view wraps them into the periodic domain
start = rng.uniform(0, L, size=(12, 2))
tracers = start[:, None, :] + times[None, :, None] * U

view = FieldMovie(
    frames=times,
    frame_label="t",
    panels=[
        FieldPanel(data=fields[0], title="kappa = 0.002", colorbar_label="scalar"),
        FieldPanel(data=fields[1], title="kappa = 0.02", colorbar_label="scalar"),
    ],
    colormap="RdBu_r",
    extent=(0, L, 0, L),
    periodic=True,
    trace_y_label="variance",
    trace_y_scale="log",
)
view.add_points([0, 1], positions=tracers, tail_length=2, name="tracers")
for kappa, v in zip((0.002, 0.02), variances):
    view.add_trace(times, v, label=f"kappa = {kappa}")
view.show(title="Field Movie Example", open_in_browser=True)
```

<iframe data-src="./tutorial_field_movie_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

Each `FieldPanel` holds an array of shape (frames, ny, nx), with row 0 at the bottom; NaN is drawn transparent. `extent` gives the field's (x0, x1, y0, y1) in data units, the units of the readout and of point positions. Colors:

- **`colormap`** is one of viridis, magma, cividis, gray, RdBu_r, coolwarm and PuOr_r, a list of hex colors, or any matplotlib colormap name (if matplotlib is installed). With a diverging colormap (RdBu_r, coolwarm, PuOr_r) the default range is symmetric about zero; `symmetric` overrides this.
- **The color range** is `vmin` and `vmax`, or the 0.5th to 99.5th percentiles of the data. With `shared_color_range` (the default) the panels share one range, so they can be compared by color; a panel can set its own `colormap`, `vmin`, `vmax` and `scale`.
- **`scale="log"`** colors by log10 of the value, for quantities such as a dissipation rate that span decades; values that are zero or negative are drawn transparent.

`add_points` draws a set of points, an array of shape (items, frames, 2), over one panel or a list of panels, with a tail of `tail_length` in frame-axis units; NaN hides an item at a frame. With `periodic=True` positions are wrapped into the extent and tails are broken where they cross the boundary. `add_trace` adds a curve to the strip below the panels (`trace_y_scale` can be "log"); its legend shows each trace's value at the current frame. In the viewer:

- **The slider**, **Play** (at `fps` frames per second at 1x, from 0.25x to 4x) and the step buttons set the frame; the arrow keys step and the space bar plays. Clicking or dragging in the trace strip also sets the frame.
- **Hovering** over a field draws a crosshair at that point in every panel and shows the value of each panel there (with ≥ or ≤ where the value is clipped by the color range).
- **Checkboxes** show and hide each set of points.

Fields are quantized to 8 bits over each panel's color range (`quantization="uint16"` keeps 16 bits, for a finer readout) and stored one frame per chunk, and the viewer loads only the frames it shows, a few ahead while playing. Playback waits for frames that are still loading. A frame of n x n pixels takes up to n² bytes per panel (2n² with 16 bits) before compression, and fields with fine structure compress little, so long movies of large grids may need to be downsampled in space or time.

## MountainLayout

The MountainLayout provides a workspace-style interface. The left panel has a button for each view, and below them any control views; the right panel has two tabbed workspaces (north and south) in which the views are opened.

### Basic Usage

Here we show a frequency-modulated tone with occasional chirps, both as a trace and as a spectrogram. Click a button on the left to open a view in the focused workspace; click a workspace to focus it.

```python
import numpy as np
import figpack.views as vv

fs = 1000
t = np.arange(0, 20, 1 / fs)
rng = np.random.default_rng(0)
freq = 150 + 80 * np.sin(2 * np.pi * t / 7)
x = np.sin(2 * np.pi * np.cumsum(freq) / fs) + 0.3 * rng.standard_normal(len(t))
for t0 in [3, 9.5, 15]:
    s = t[(t >= t0) & (t < t0 + 0.6)] - t0
    x[(t >= t0) & (t < t0 + 0.6)] += 1.5 * np.sin(2 * np.pi * (300 * s + 150 * s**2))

trace = vv.TimeseriesGraph(y_label="Amplitude")
trace.add_uniform_series(name="signal", start_time_sec=0, sampling_frequency_hz=fs, data=x.astype(np.float32))

# a simple spectrogram: power in consecutive 128-sample windows
win = 128
segments = x[: len(x) // win * win].reshape(-1, win) * np.hanning(win)
power = np.log10(np.abs(np.fft.rfft(segments, axis=1)) ** 2 + 1e-3)
spectrogram = vv.Spectrogram(start_time_sec=0, sampling_frequency_hz=fs / win, data=power.astype(np.float32), frequency_min_hz=0, frequency_delta_hz=fs / win)

notes = vv.Markdown("The trace and the spectrogram share a time axis.")

layout = vv.MountainLayout(
    items=[
        vv.MountainLayoutItem(label="Trace", view=trace),
        vv.MountainLayoutItem(label="Spectrogram", view=spectrogram),
        vv.MountainLayoutItem(label="Notes", view=notes, is_control=True, control_height=150),
    ]
)
layout.show(title="Mountain Layout Example", open_in_browser=True)
```

<iframe data-src="./tutorial_mountain_layout_example/index.html?embedded=1" width="100%" height="600" frameborder="0" loading="lazy"></iframe>

### MountainLayoutItem Properties

Each item in the mountain layout can have the following properties:

- `label` (required): Display name for the view button
- `view` (required): The figpack view to contain
- `is_control` (optional): Whether this is a control view (appears in bottom panel)
- `control_height` (optional): Height in pixels for control views
