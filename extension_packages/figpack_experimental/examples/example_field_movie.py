"""
FieldMovie example: a smooth random scalar carried by a uniform flow on a periodic
square, at two diffusivities.

The two panels share a color range, so the faster decay of the more diffusive scalar
is seen in color; hover to read both fields at the same point. The tracers move with
the flow and wrap around the domain, and the strip below shows the variance of each
field against time on a log axis, with a cursor at the current frame.
"""

import sys

import numpy as np

from figpack_experimental.views import FieldMovie, FieldPanel


def main():
    n, L = 128, 2 * np.pi
    rng = np.random.default_rng(0)
    k = np.fft.fftfreq(n, d=L / n) * 2 * np.pi
    KX, KY = np.meshgrid(k, k)  # x along columns, y along rows
    k2 = KX**2 + KY**2
    phi0_hat = np.fft.fft2(rng.normal(size=(n, n))) * np.exp(-k2 / 8)  # smooth blobs
    U = np.array([0.6, 0.25])  # uniform flow
    times = np.linspace(0, 10, 101)

    fields, variances = [], []
    for kappa in (0.002, 0.02):
        # exact solution: phi_hat(k, t) = phi0_hat(k) exp(-kappa k^2 t - i k.U t)
        f = np.array(
            [
                np.fft.ifft2(
                    phi0_hat
                    * np.exp(-kappa * k2 * t - 1j * (KX * U[0] + KY * U[1]) * t)
                ).real
                for t in times
            ],
            dtype=np.float32,
        )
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

    if len(sys.argv) > 1 and sys.argv[1] == "--save":
        view.save(sys.argv[2], title="Field Movie Example")
    else:
        view.show(title="Field Movie Example", open_in_browser=True)


if __name__ == "__main__":
    main()
