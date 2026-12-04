"""
LinkedCurves example with logarithmic axes: power spectra of two simulated runs,
eight realizations each.

Left: every realization's spectrum, with the mean and a band of +- one standard error
for each run. Right: the means compensated by k^(5/3), with error bars, against the
Kolmogorov value. The shaded interval is the range a spectral slope would be fitted
over. Hover a curve to highlight it in both panels; click a run in the legend to hide
it.
"""

import sys

import numpy as np

from figpack_experimental.views import LinkedCurves


def main():
    rng = np.random.default_rng(2)
    k = np.logspace(0, 2.5, 40)
    runs = {"run A": -5 / 3, "run B": -2.0}
    labels, groups, spectra = [], [], []
    for run, slope in runs.items():
        for i in range(8):
            E = (
                k**slope
                * np.exp(-((k / 200) ** 2))
                * np.exp(rng.normal(0, 0.15, len(k)))
            )
            labels.append(f"{run}, realization {i + 1}")
            groups.append(run)
            spectra.append(E)
    spectra = np.array(spectra)
    labels += [f"{run}, mean" for run in runs]
    groups += list(runs)

    view = LinkedCurves(item_labels=labels, item_groups=groups, num_columns=2)
    p_spec = view.add_panel(
        title="Spectra", x_label="k", y_label="E(k)", x_scale="log", y_scale="log"
    )
    p_comp = view.add_panel(
        title="Compensated means",
        x_label="k",
        y_label="k^(5/3) E(k)",
        x_scale="log",
        y_scale="log",
    )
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
        view.add_curve(
            p_comp,
            item=item,
            x=k,
            y=k ** (5 / 3) * mean,
            y_err=k ** (5 / 3) * se,
            style="line+markers",
        )
    view.add_reference_line(p_comp, y=1, label="Kolmogorov")

    if len(sys.argv) > 1 and sys.argv[1] == "--save":
        view.save(sys.argv[2], title="Linked Curves Log Axes Example")
    else:
        view.show(title="Linked Curves Log Axes Example", open_in_browser=True)


if __name__ == "__main__":
    main()
