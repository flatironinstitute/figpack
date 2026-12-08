"""
Stacked multi-channel LFP with channel labels, detected events and annotation.

Synthetic data: 24 channels (two hemispheres x 12 channels) sampled at 1 kHz
for 135 s, with background activity, interictal spikes, a few high-frequency
oscillations (HFOs) and one seizure. Detected spikes and the seizure are shown
as interval series on the same graph.

In the viewer:
- Channel names are drawn at the left of each trace and stay in place while
  you pan and zoom in time.
- The "Channels" button in the toolbar shows or hides channels; the visible
  channels are re-stacked to fill the view.
- The amplitude buttons (A- / A+) scale the traces without changing their
  spacing.
- Annotate mode marks time points and intervals, which can be exported as CSV.
"""

import numpy as np

import figpack.views as vv


def main():
    view = example_timeseries_graph_lfp_channels()
    view.show(
        title="Stacked LFP channels with labels",
        description=__doc__,
        open_in_browser=True,
    )


def example_timeseries_graph_lfp_channels():
    data, channel_names, fs, spike_times, seizure = make_synthetic_lfp()

    G = vv.TimeseriesGraph(
        y_label="LFP (uV)",
        hide_y_gridlines=True,
        allow_annotation=True,
    )

    # Detected events, drawn first so the traces are on top
    G.add_interval_series(
        name="seizure",
        t_start=np.array([seizure[0]]),
        t_end=np.array([seizure[1]]),
        color="red",
        alpha=0.15,
    )
    G.add_interval_series(
        name="non-seizure spike",
        t_start=spike_times - 0.05,
        t_end=spike_times + 0.05,
        color="green",
        alpha=0.25,
    )

    # All channels as one uniform series. channel_spacing stacks the channels
    # (channel 0 at the top) and makes the viewer label each trace by name.
    G.add_uniform_series(
        name="LFP",
        start_time_sec=0.0,
        sampling_frequency_hz=fs,
        data=data,
        channel_names=channel_names,
        colors=["black"] * len(channel_names),
        channel_spacing=1500,
    )
    return G


def make_synthetic_lfp(seed: int = 0):
    rng = np.random.default_rng(seed)
    fs = 1000.0
    duration_sec = 135.0
    n = int(duration_sec * fs) + 1
    t = np.arange(n) / fs

    sides = ["Left", "Right"]
    n_per_side = 12
    channel_names = [f"{side} ch{i + 1}" for side in sides for i in range(n_per_side)]
    n_ch = len(channel_names)

    # Background: 1/f-like noise plus a theta rhythm, scaled per channel
    data = np.zeros((n, n_ch), dtype=np.float32)
    theta = np.sin(2 * np.pi * 7.5 * t)
    for c in range(n_ch):
        white = rng.standard_normal(n)
        brown = np.cumsum(white)
        # high-pass: subtract a 0.5 s moving average (edge-padded)
        padded = np.pad(brown, 250, mode="edge")
        brown -= np.convolve(padded, np.ones(501) / 501, mode="valid")
        pink = 0.5 * white + 0.08 * brown
        gain = rng.uniform(40, 90)
        data[:, c] = gain * pink / np.std(pink) + rng.uniform(20, 60) * theta

    # Interictal spikes: a sharp transient followed by a slow wave, seen on
    # one side more than the other
    spike_times = np.sort(rng.uniform(2, duration_sec - 2, size=60))
    k = np.arange(-150, 400) / fs
    spike_shape = -np.exp(-(k / 0.012) ** 2) + 0.35 * np.exp(-(((k - 0.12) / 0.06) ** 2))
    for ts in spike_times:
        i0 = int(ts * fs) - 150
        side = rng.integers(2)
        amps = np.where(np.arange(n_ch) // n_per_side == side, 1.0, 0.3)
        amps = amps * rng.uniform(600, 1200) * rng.uniform(0.6, 1.0, size=n_ch)
        data[i0 : i0 + len(k), :] += np.outer(spike_shape, amps).astype(np.float32)

    # HFOs: short 200 Hz bursts on a few channels
    for _ in range(15):
        ts = rng.uniform(2, duration_sec - 2)
        i0 = int(ts * fs)
        m = 60
        burst = np.sin(2 * np.pi * 200 * np.arange(m) / fs) * np.hanning(m)
        for c in rng.choice(n_ch, size=3, replace=False):
            data[i0 : i0 + m, c] += 300 * burst

    # Seizure: 4 Hz spike-and-wave discharge that builds up and ends abruptly
    seizure = (80.0, 100.0)
    i0, i1 = int(seizure[0] * fs), int(seizure[1] * fs)
    ts = t[i0:i1] - seizure[0]
    envelope = np.minimum(1.0, ts / 8.0)
    phase = (4.0 * ts) % 1.0
    swd = -np.exp(-((phase - 0.1) / 0.03) ** 2) + 0.4 * np.sin(2 * np.pi * phase)
    for c in range(n_ch):
        data[i0:i1, c] += (rng.uniform(800, 1600) * envelope * swd).astype(np.float32)

    return data, channel_names, fs, spike_times, seizure


if __name__ == "__main__":
    main()
