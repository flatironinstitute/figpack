# Change Log

## [0.4.8] - 2026-12-07

- TimeseriesGraph: the channels of a uniform series with `channel_spacing` (stacked channels) are labeled by name at the left of the plot, at the height of each channel's zero line, in place of the y tick values, which only reflected the offsets. The left margin grows to fit the names, and labels that would overlap are skipped. A "Channels" button lists the stacked channels with checkboxes, a filter box, "All" and "None", and an "only" button per channel; hidden channels are left out of the plot, the y range and the legend, and the shown ones are restacked. A− and A+ buttons scale the trace amplitudes by 1.5 without changing the spacing. These controls are in the second toolbar row, before the annotation controls. Documented in the basic views tutorial, with a new example (examples/views/example_timeseries_graph_lfp_channels.py)
- SVG export of a TimeseriesGraph with line, marker or uniform series failed with "measureText is not a function"; the SVG context now measures text on an offscreen canvas. The export also leaves out the y tick values when the view hides them

## [0.4.7] - 2026-12-04

- figpack_experimental 0.1.23: FieldMovie view, 2D scalar fields (`FieldPanel`, shape frames x ny x nx) drawn side by side at a shared frame, with a slider, playback (0.25x to 4x of `fps`), step buttons and arrow keys. The frame axis can be time or any swept parameter. Hovering a point draws a crosshair at that point in every panel and reads out every panel's value there. Colormaps are viridis, magma, cividis, gray, RdBu_r, coolwarm and PuOr_r, a list of hex colors, or a matplotlib colormap name; the color range is shared across panels by default, symmetric about zero for the diverging colormaps, and can be logarithmic (`scale="log"`), with a colorbar per panel. `add_points` draws sets of points (such as tracers) over one or more panels with tails, wrapped into the domain and broken at its boundary when `periodic=True`; `add_trace` adds curves to a strip below the panels with a cursor at the current frame, a legend with each trace's value at that frame, and click-to-seek. Fields are quantized to 8 bits (or 16, `quantization="uint16"`) over each panel's color range and stored one frame per chunk; the viewer loads only the frames it shows, prefetches while playing, and waits for frames that are still loading. Documented in the misc tutorial
- figpack_experimental 0.1.23: LinkedCurves panels can have logarithmic axes (`x_scale="log"`, `y_scale="log"`), labeled at powers of ten with 2 and 5 between them when there is room. `add_curve` takes `y_err` for error bars; `add_band` fills a band of an item between two curves (such as mean +- standard error), drawn behind the curves in the item's color and hidden and highlighted with the item; `add_x_span` shades an interval of x with an optional label; and `add_reference_line` draws a horizontal or vertical line. Documented in the misc tutorial

## [0.4.6] - 2026-11-19

- MountainLayout: opening a different view as a tab in a workspace that already shows a view no longer breaks it. The content area was not remounted when the active tab changed, so the previous view was handed the new tab's data (for example "Markdown Load Error: Dataset 'content_data' not found", or "Failed to load unit locations data")
- figpack_experimental 0.1.22: RingRaster view, units drawn as dots on a ring at an angle each (for example the preferred direction of head-direction cells) that flash as they spike, at the current time of the figure's shared time axis. Clicking a time in a timeline view moves the ring there, and its playback controls (play at 0.1x to 10x, step 1 s) move the shared time; when the timeline is zoomed far out, Play first zooms it to about 30 s of playback. `add_needle` adds angle series drawn as needles, hidden where no sample is near the current time. Units close in angle are moved to inner rings, and hovering shows a unit's label and angle. Spikes and needle samples are stored sorted by time with an index of time blocks, and the viewer loads only the blocks near the current time. Documented in the misc tutorial
- figpack_experimental 0.1.21: LinkedCurves view, items drawn as curves in several panels with their own axes (`add_panel`, `add_curve`), linked by item: hovering over a curve highlights that item in every panel, click selects it and shift-click adds more. An item can have several curves in a panel (lines, markers or both, optionally dashed), and named series get a small legend in the panel. Items can be grouped (`item_groups`), with a legend above the panels that hides a group on click, shows only that group on shift-click and highlights it on hover. Panels can use a symlog x axis (`x_scale="symlog"`) with explicit ticks. Documented in the misc tutorial
- figpack_experimental 0.1.20: LinkedTrajectories view, the same set of items drawn as 2D trajectories in one or more panels (`TrajectoryPanel`) that share a time axis. A time slider with playback moves a marker along every trajectory and draws a tail behind it (its length is set in the viewer, and the full paths can be drawn faintly behind). Hovering over a curve highlights that item in every panel and shows its label; click selects it and shift-click adds more. Optional `item_colors`, `highlight_interval` (a band on the time slider, such as the window an analysis was fitted on), `equal_aspect` per panel and `num_columns` for a grid of panels. Documented in the misc tutorial
- figpack_experimental 0.1.19: StackedTraces view, a multi-channel signal sampled at a uniform rate and stacked vertically, with a channel list for showing and hiding channels in the viewer. The view computes the vertical offsets, so the shown channels are restacked to fill the height. Checkboxes turn channels on and off (shift-click for a range), and a text box highlights the channels whose names match, which can then be viewed alone, shown or hidden. Hovering over a trace or a row draws the trace in black. Data are stored with the MultiChannelTimeseries downsampling levels; optional `channel_colors`. Documented in the misc tutorial

## [0.4.5] - 2026-11-05

- DataFrame view: columns are sized to their content (they had a fixed width of 8 px per character, between 80 and 200 px), numeric columns are right-aligned with tabular digits, and the text uses a sans-serif font. A shadow at the left or right edge shows when the table can be scrolled horizontally, since overlay scrollbars are hidden until scrolling. The sort indicator is a small arrow rather than an emoji
- Docs front page: the examples are no longer rotated every few seconds. One example is shown at a time (a featured example chosen at random to start), with previous and next buttons, a menu of all examples grouped by tutorial, a "How it's made" link to the section of the docs with its code, and an "Open full size" link that opens the figure in a new tab. The list is made from the built docs by devel/generate_example_rotator.py, as example_rotator.json. Each figure embedded in the tutorials also has an "Open in new tab" link below it

## [0.4.4] - 2026-11-05

- Markdown view: renders GitHub-flavored markdown (tables, strikethrough, task lists) and LaTeX math between `$...$` (inline) or `$$...$$` (display), as in the About dialog. Math is rendered as MathML, which current browsers display natively, so no fonts are added to figures. A literal dollar sign needs to be written as `\$`. Raw HTML is still not rendered. Code blocks with a language get syntax highlighting
- The figure title is stored in the root zarr group as `figure_title` (and is `props.figure_title` of the root node in the figure spec). It was stored as `title`, which replaced the title of a root Box or VerticalLayout, so such a layout showed the figure title instead of its own. The viewer still reads `title` for figures made with earlier versions, and the remix page uses either when naming an exported patch
- MountainLayout opens with its first view in the north workspace and its second in the south workspace; both workspaces were empty until a view button was clicked
- Curation (the "Curate Figure" button) of a figure that is not hosted on a figpack server, for example a figure on a static documentation site, works in the browser with a note that the changes cannot be saved; it showed "Cannot curate: figpackManageUrl is not set"
- figpack_spike_sorting 0.1.18: CrossCorrelograms shows the first four units when no units are selected (it was empty); RasterPlot uses the same unit colors as UnitsTable and the other views; UnitSimilarityMatrix has a margin around the matrix and unit ID labels when the cells are large enough, and its "select similar" button is labeled; UnitMetricsGraph lists the metric labels in the order given, rather than the keys sorted alphabetically; the UnitsTable recolor button (previously labeled "rc", and failing with "Invalid mode") reassigns unit colors
- figpack_3d 0.1.5: MeshView viridis and plasma colormaps are interpolated from matplotlib's tables (the polynomial fits were wrong: plasma ended in green and viridis in purple); colormap colors are treated as sRGB, and the lights are scaled for three.js physical light units, so mesh colors are no longer washed out and dark
- figpack_force_graph 0.1.4: ForceGraphView zooms to fit the graph while the layout settles and on resize, until the user zooms, pans or drags
- figpack_experimental 0.1.18: MultiChannelIntervals shows the first interval on load; it was blank until an interval was selected
- figpack_experimental 0.1.17: LossyVideo takes optional `start_time_sec` and `sampling_frequency_hz` (frames per second of data time, default `fps`). With a start time, the video is synchronized with the other time-based views in the figure: frame i is shown at `start_time_sec + i / sampling_frequency_hz`, the slider and Play move the shared current time, and playback advances `fps` frames per second of wall-clock time, continuing from wherever another view moves the time. Without a start time the video plays standalone as before
- figpack_experimental 0.1.17: LinearDecode draws the observed-position overlay on its own (full resolution) time base; it was drawn on the time base of the possibly downsampled decode data, so it was misaligned when zoomed out
- figpack_nwb 0.1.9: PlaneSegmentation supports sparse `pixel_mask` ROIs (as in Allen Brain Observatory files), in addition to `image_mask`. The masks are stored in the figure as flat x, y and weight arrays with `pixel_mask_index`
- figpack_nwb 0.1.9: PlaneSegmentation reads the NWB file with h5py (over remfile for URLs), fetching only the datasets it needs, instead of building a lindi index of the whole file first. For a 1 GB Allen file this takes seconds rather than more than ten minutes. `use_local_cache=True` now uses a remfile disk cache. figpack_nwb now depends on h5py and remfile

## [0.4.3] - 2026-11-04

- Style keys for appearance: font sizes, font family, text, background, gridline, title bar and border colors, and colormaps. Every view has `set_style(**keys)` (unknown keys raise a ValueError), and a style cascades: each view's effective style is the style of the view containing it with its own keys merged over it, so a style on the root view styles the whole figure. Styles appear as `props.style` in the figure spec, and the spec reference gets a Style section listing the keys used by the figure's views, so remixes can change appearance. Used by TimeseriesGraph, MultiChannelTimeseries, Spectrogram, Box, VerticalLayout, TabLayout, Splitter, CaptionedView and Markdown; keys are listed in docs/styling_figures.md
- TimeseriesGraph: `style=` argument; the axes margins grow to fit larger fonts; the legend widens to fit long series names and can be placed at `"southwest"` and `"southeast"`
- MultiChannelTimeseries and Spectrogram: `y_label` and `hide_nav_toolbar` arguments and spec props (y_label defaults "Value" and "Frequency (Hz)"); Spectrogram and Markdown get figure spec schemas
- Time series views no longer reserve an empty toolbar row when all custom toolbar actions are inline, or when the toolbar is hidden
- figpack-manage remix page: the assistant is told to use `props.style` for appearance changes

## [0.4.2] - 2026-11-03

- TimeseriesGraph: `allow_annotation=True` adds an "Annotate" mode to the viewer for marking times of interest. Double-click places a point, drag marks an interval, and click selects an annotation (Delete removes it, Ctrl+Z undoes). Labels are typed in the viewer for the selected annotation, or applied with number keys once they exist. Export CSV writes `label,start_time,end_time` (end_time is empty for points); Import CSV replaces all annotations with those in a CSV file; Clear all asks for confirmation. Annotations are saved in the browser's localStorage, per figure and view
- SVG export: a Spectrogram inside a layout (e.g. Box) now exports its heatmap; previously only the axes were drawn
- figpack-api-cf: the figure limit now applies per bucket and counts only unexpired figures. New `buckets.max_figures_per_user` column (migration 0013): NULL is the default of 1000, 0 is no limit. figpack-manage: "Max figures per user" field in the Add and Edit Bucket dialogs
- figpack-api-cf: `POST /figures/delete-bulk` (`{ figureUrls }`, up to 100) deletes several figures; pinned figures and figures the caller does not own (unless admin) are skipped and reported. figpack-manage: Figures page checkboxes and Delete selected, with confirmation
- figpack-api-cf: `GET /figures/list` accepts `expired=true`, and filtering by the default bucket includes legacy rows with no bucket. figpack-manage: "Show only expired figures" switch and a page size selector (25/50/100) on the Figures page
- figpack-api-cf: `GET /figures/list` accepts camelCase sort fields (`createdAt`, `ownerEmail`, ...), so sorting by owner on the Figures page works

## [0.4.1] - 2026-10-24

- figpack-manage remix page: "Apply patch" takes a remix patch file from disk and merges it into the spec the remix renders, with the same rules as `remix=` in Python (implemented in TypeScript; both run the shared cases in tests/remix_patch_cases, and figpack-manage `npm test` runs them with vitest). The spec script is rewritten as formatted JSON, the preview re-renders, and a dialog lists what changed and each skipped part, with Undo. Export patch on a remix of a figure made with a patch now includes that patch, so the export reproduces the remix on a figure made without one
- `view.show(..., remix=...)` and `view.save(..., remix=...)` apply a remix patch (a path to a patch file exported from the remix page, or the loaded dict) to the figure spec before index.html is written; the data is unchanged. Props replace per key, children merge by name, and `data`/`view_type` replace (a `data` path must exist in data.zarr). Parts that do not match the figure are skipped with a printed warning (e.g. `remix: no child 'item_2' under 'item_0'; skipped`). index.html records the applied patch and the skipped parts in a `<script type="application/json" data-figpack-remix-patch>` element. Merge cases shared with the remix page are in tests/remix_patch_cases
- figpack-manage remix page: "Export patch" downloads a remix patch, `<title>-remix.json`, with the changes the remix makes to the figure spec (props that changed, as whole values, and children by name), to apply when the figure is made again. The remixed spec is the one the page passes to `figpack.render`, captured by a script injected into the preview, so a spec script edited into other JavaScript still exports; the original spec is read from the figure's index.html. The dialog lists what the patch changes, lists edits it cannot carry (markup, styles or scripts outside the spec script, or code in the spec script) and shows the Python call that applies it. Format: docs/remix_patches.md
- figpack_spike_sorting 0.1.17: `Autocorrelograms.from_sorting` and `CrossCorrelograms.from_sorting` (and the `from_spikeinterface_widget` methods) work with current spikeinterface; they no longer import spikeinterface's private `to_attr` and `make_serializable` helpers, which were moved or removed
- figpack-api-cf: `POST /figures/copy` (`x-api-key`, `{ sourceUrl, bucket? }`) copies any completed, unexpired figure (ephemeral, someone else's or your own) into a new figure owned by the caller, with the destination bucket's default expiration and the source's title. The copy goes to the requested bucket if given, otherwise stays in the source's bucket when the caller may upload there (owner, authorized user, or a public bucket), otherwise goes to the default bucket. Files are copied server-side with S3 CopyObject (all pages, remixes, annotations, assets, zarr and extension files), within one bucket or between Cloudflare R2 buckets on the same account when the destination's credentials can read the source; other combinations (other Cloudflare accounts, AWS) return "Copying between these buckets isn't supported yet." manifest.json is rewritten to list the copied files and figpack.json is written fresh. New figures-table columns `copied_from_url`, `copied_from_owner_email`, `original_url` and `original_owner_email` (migration 0011) record provenance; a copy of a copy keeps the original. figpack.json of a copy has `copiedFrom: { figureUrl, ownerEmail, copiedAt }` and `original: { figureUrl, ownerEmail }` (`ownerEmail` is null for an anonymous ephemeral figure). Copies count against the per-user figure limit, are rate limited to 20 per user per hour, and are capped at 5 GB and 500 files (admins are exempt from the size cap)
- figpack-manage: "Copy to my figures" button on the Manage Figure page for logged-in users ("Duplicate" on your own figures); it copies the figure with `POST /figures/copy` and opens the copy's page. Copied figures show "Copied from <figure> · originally created by <email>" (or "originally an ephemeral figure"), with a link to the original figure for a copy of a copy
- figpack-manage remix page: a logged-in user who does not own the figure gets "Save as a copy" instead of a disabled "Save remix". It copies the figure into the user's figures (`POST /figures/copy`), saves the remix as a new `remix-N.html` in the copy, moves the browser draft (page and chat) to it and opens the copy's remix, where later saves update that page. Owners keep the existing flow
- figpack-figure: the Figure Info dialog shows "Copied from <figure> · originally created by <email>" (or "originally an ephemeral figure") for a copied figure, from the `copiedFrom` and `original` fields of figpack.json; the Figure Info button also appears for a copy without a title or description
- figpack-api-cf: migration 0012 recreates the `rate_limits` table so its `endpoint_type` check allows every endpoint type the code uses; inserts for `send_api_key` and `request_account` previously failed, so those rate limits were not enforced
- figpack_nwb 0.1.8, figpack_franklab 0.1.11, figpack_3d 0.1.4, figpack_force_graph 0.1.3: figure spec schemas for PlaneSegmentation, PoseEstimation (`node_names`), DecodedPositionAnimation (trail length, scatter size, patch and arrow colors, arrow length), TrackAnimation, ThreeDView and MeshView (`config`), and ForceGraphView (`config`); these packages now require figpack>=0.4.0. ThreeDView and ForceGraphView always write `config` so it appears in the spec
- figpack_spike_sorting 0.1.16: figure spec schemas for all spike sorting views, so their user-facing settings appear in the figure spec (CrossCorrelograms `hide_unit_selector`, UnitsTable `columns`, SortingCuration `default_label_options`, UnitLocations and SpikeLocations `disable_auto_rotate`, UnitSimilarityMatrix `range`, UnitMetricsGraph `metrics`, TiledImage layer `label`); Autocorrelograms, AverageWaveforms, RasterPlot and SpikeAmplitudes are documented without props. Requires figpack>=0.4.0
- figpack_experimental 0.1.16 and figpack_slides 0.2.12 (both now require figpack>=0.4.0): figure spec schemas for their views. SphereEmbedding exposes colormap, playback_speed, vmin and vmax; Slide exposes title, hide_title, header, footer, background_color and slide_metadata (arrows); TitleSlideContent exposes title, subtitle and author; slides Markdown exposes font_size; Slides and Slide list their child views. ClusterLens, EditableNotes, FmriBold, LinearDecode, LossyVideo, MEAMovie and MultiChannelIntervals are documented without props
- figpack_experimental: EditableNotes now stores `initial_text` (it was never written) and shows it until the notes are edited
- figpack_slides: Slide writes `slide_metadata` only when it is not empty

## [0.4.0] - 2026-10-23

- figpack-manage remix page: a "Let the assistant see the figure" option (off by default) gives the assistant a `snapshot_figure` tool that takes a snapshot (an image) of the figure in the preview. The page captures itself with html-to-image after it has loaded and its network requests have been idle for 750 ms (up to 15 s by default, 30 s at most) and reports whether it hit the time limit; the image is sent to the model in a user message, only the latest snapshot is kept in the conversation, and thumbnails with the time waited appear in the chat
- figpack-manage: Remix page (`/remix?figure=<url>`, from a "Remix" button on the Manage Figure page) that renders an in-memory copy of a figure's index.html in a sandboxed iframe, with a text editor for the page; the copy loads the original figure's data and code. Figures need a figure spec in index.html to be remixed. A console panel shows the page's console output, uncaught errors and failed resource loads. A chat panel runs an agent in the browser that edits the page through the figpack LLM endpoint (tools: read the page, find-and-replace edit, read the console), with a model selector and the cost of each turn and of the session. The page and chat are kept as a draft in the browser (IndexedDB, per figure) until reset. The figure's owner can save a remix as `remix-N.html` in the figure directory (listed in manifest.json, so `patch-figure` updates it), and update it later. A saved remix (or any other .html page of a figure) can itself be remixed
- figpack-figure: resolve the figure directory from `document.baseURI`, so a page with `<base href>` (such as a remix rendered via iframe srcdoc) loads the figure's data. The Manage Figure button links to the figure's index.html, also from other pages of the figure
- figpack-manage: LLM Spending panel on the admin page showing LLM proxy cost and requests for today (against the daily cap), the last 30 days and all time, per user and per day
- figpack-api-cf: `POST /llm/chat-completions` forwards chat-completion requests from authenticated users to OpenRouter with a figpack-owned key (models restricted to an allowlist, `max_tokens` capped) and records each request's tokens and cost in a new `llm_usage` table (migration 0010); the response is OpenRouter's plus `figpack_cost_usd`. Per-user daily caps on requests and cost, plus a figpack-wide daily cost cap. `GET /llm/usage` returns the caller's request, token and cost totals, overall and per day for the last 30 days, and for admins the totals across all users and per user
- Add `figpack remix <url>`: for making a remix (a modified copy of a figure's page that uses the original figure's data); downloads the figure's index.html to ~/.figpack/remixes/<figure id>, serves it on localhost with other files proxied from the remote figure, reloads the page on local changes, writes the browser console to a log file, and prints a line to hand to an AI agent
- Figure spec: index.html now contains a `figpack.render(spec)` script with the figure's layout and user-facing settings, plus a short reference for the view types it uses; spec props override the zarr attributes, so editing index.html changes the figure. Exposed props are declared by per-view `spec_schema`s (Box, Splitter, TabLayout, Gallery, VerticalLayout, MountainLayout, CaptionedView, TimeseriesGraph, MultiChannelTimeseries)
- Any .html page in a figure directory (not only index.html) now loads the figure's data
- `patch-figure` updates the bundle references in each .html page instead of replacing index.html, so figure specs and remixed pages are kept; all .html pages are backed up
- Fix reading zarr data from servers that ignore HTTP Range requests (previously returned wrong bytes)
- TimeseriesGraph: `y_range`, `hide_x_gridlines` and `hide_y_gridlines` now take effect
- TabLayout: `initial_tab_index` now takes effect
- Remove Figpack Documents (documents.figpack.org): the figpack-documents app, the /documents API endpoints and figpack_documents table (migration 0009), and the document references panel in figpack-manage
- Remove figpack-serve (serve.figpack.org) and the figpack.org/view redirect to it; the Zenodo archival guide now uses `figpack view` with the Zenodo URL
- figpack_experimental: SphereEmbedding view - 3D rendering of a sphere embedded into a new geometry, with scalar field heatmaps, pull-back-to-sphere control, and optional time playback
- figpack_experimental: SphereEmbedding - colormap (now defaulting to jet), playback speed and color range are settable at figure creation; added color range sliders, a back-to-start button, and a responsive control layout for narrow widths
- figpack_experimental: SphereEmbedding - playback waits for frames to arrive rather than running ahead of the lazily loaded data, and reads ahead over a wider window with prioritized requests to reduce stuttering

## [0.3.18] - 2026-03-03

- Fix svg export for raster plot view
- Render more points when exporting timeseries views to SVG (2x resolution)

## [0.3.17]

- Update ClusterLens figure
- Add TiledImage view
- Add SpikeLocations and UnitSimilarityMatrix views
- Fix svg export

## [0.3.16] - 2026-01-22

- Updated visibility logic to ensure figures display when embedded in iframes

## [0.3.15] - 2026-01-21

- Added ClusterLens
- Support javascript assets for extensions (for workers)

## [0.3.14] - 2026-01-12

- Implement figpack upload command line tool to upload a figure from a local directory
- Y Zoom on Spectrogram view

## [0.3.13] - 2025-12-18

- figpack_experimental: MEAMovie view
- New vertical layout view - vertical scroll of multiple items with fixed specified heights
- cache plotly .js download
- Support other_extensions attribute

## [0.3.12] - 2025-12-09

- Fix python calls to patch_figure and revert_patch_figure to get api key from environment variable FIGPACK_API_KEY
- Update manifest for patch-figure
- TSG: select-zoom-y mode

## [0.3.11] - 2025-12-04

- In figpack-manage, persist page number when navigating away and back to figures page
- Implement border_color option for interval series in TimeseriesGraph view, auto, none, or specific color

## [0.3.10] - 2025-12-04

- TSG: fix line color bug
- Implement patch-figure and revert-patch-figure commands

## [0.3.9] - 2025-12-02

- Fix export SVG for Spectrogram view

## [0.3.8] - 2025-12-02

- Share button in status bar
- Support t_start and t_end url parameters to set initial time range
- Support viewing figures from other users of the same bucket
- Allow ephemeral=True with upload=True

## [0.3.7] - 2025-11-18

- figpack-figure: check if has been deleted and show appropriate message
- Implement PoseEstimation view in figpack_nwb extension
- Improved handling of deleted figures
- Simplification of s3 client in figpack-api-cf worker
- Use global max value for color scaling in Track Animation view
- Make Track Animation example and add to misc tutorial in docs

## [0.3.6] - 2025-11-14

- API hardening and rate limiting implemented in figpack-api-cf worker
- Remove dark mode in figpack-figure
- Fix figure deletion
- Improve TimeseriesGraph and TrackAnimation - Gillespie/Shvartsman feedback

## [0.3.5] - 2025-11-11

- figpack_franklab - improve track animation - export to SVG and fix coordinate transforms
- figpack_franklab - add controls to track animation (heatmap selection, playback speed, time bar)
- figpack: improve default chunk size calculation for Zarr datasets

## [0.3.4] - 2025-11-06

- show() returns URL of figure
- Do not render until visible - improves performance when many figures are embedded in iframes

## [0.3.3] - 2025-11-06

- Improvements to TimeseriesGraph for interval series data
- Include script in about dialog
- Documents in iframes and write to clipboard

## [0.3.2] - 2025-11-05

- Create figpack-serve with worker for preparing and serving figpack figures from source URLs
- Remove sourceUrl from figure creation API
- Remove upload by sourceUrl functionality

## [0.3.1] - 2025-11-04

- Migration fixes

## [0.3.0] - 2025-11-04

- Migration to Cloudflare

## [0.2.40] - 2025-11-03

- Figpack Documents

## [0.2.39] - 2025-10-29

- Consolidate chunks to reduce Zarr file count before upload

## [0.2.38] - 2025-10-29

- Export figures as SVG format for publication and presentation use

## [0.2.37] - 2025-10-24

- Do not use figure hash in create figure api - generate random id instead
- Implement source url for archiving, e.g. on Zenodo. See https://sandbox.zenodo.org/records/391408

## [0.2.36] - 2025-10-24

- Improve Python typing throughout
- Fix height calculation in FPCaptionedView
- In figpack_slides, support slide editing of titles
- In figpack_slides, support slide editing of markdown sections
- In timeseries graph, ensure minimum 1 pixel width for time intervals
- Sliding slide transitions in figpack_slides extension
- Add linear decode view in figpack_experimental extension
- Support url in figpack view command line tool

## [0.2.35] - 2025-10-22

- Implement embed=true query parameter for docs for embedding in presentations
- Slides: box layout on right
- Documentation: Lazy iframes
- Add CITATION.cff and create github release for zenodo doi

## [0.2.34] - 2025-10-21

- New multi channel intervals view in figpack_experimental extension
- New CaptionedView view in main figpack package
- Fix spacing in slides
- Add ensureVisible option to setCurrentTime, and use this in MultiChannelIntervals view
- Enhance MultiChannelIntervals

## [0.2.33] - 2025-10-13

- Remove advanced markdown processing in main Markdown view (keep it simple)
- Add advanced markdown processing in figpack_slides extension

## [0.2.32] - 2025-10-10

- Parse markdown in figpack_slides
- Description field in figpack_view.save()
- Fix rendering issue for uniform data in TimeseriesGraph view (need canceled flag in draw options)

## [0.2.31] - 2025-10-08

- Table of contents for figpack slides
- In full screen mode, hide the status bar

## [0.2.30] - 2025-10-08

- Fix bug when using zarr 3, remove "chunks=True" from create_dataset calls

## [0.2.29] - 2025-10-08

- Figpack Slides extension package!
- Enhanced markdown
- Iframe view

## [0.2.28] - 2025-10-07

- Implement timestamps_for_inserting_nans parameter for uniform data in TimeseriesGraph view

## [0.2.27] - 2025-10-02

- Add example rotator to docs index page
- Add channel_spacing and auto_channel_spacing to TimeseriesGraph uniform data

## [0.2.26] - 2025-10-02

- Box Layout - do not leave room for empty titles
- figpack_3d - mesh view with sphere example

## [0.2.25] - 2025-09-25

- Fix bug where FIGPACK_REMOTE_ENV=1 was not forcing upload=True

## [0.2.24] - 2025-09-24

- Support FIGPACK_REMOTE_ENV environment variable to indicate remote/cloud environment (Colab/JupyterHub) or local environment for purposes of determining ephemeral behavior

## [0.2.23] - 2025-09-24

- Hardening of api for create/upload/finalize figure (retries, etc)
- Implement MountainLayout view

## [0.2.22] - 2025-09-24

- Support custom Zarr codecs defined in figpack extensions
- Move mp4 decoder to figpack_experimental extension
- Rename jfm -> experimental in figpack_experimental extension
- Fix ephemeral bug
- Fix bug where manage figure button was not showing up

## [0.2.21] - 2025-09-17

- Remove chroma-js dependency
- Move main plugin to figpack-figure main package (no longer a separate package)
- Code cleanup
- MP4 codec for Zarr
- Lossy video view in figpack_experimental extension

## [0.2.20] - 2025-09-16

- Export as SVG for Timeseries Graph, Spectrogram, Multichannel Timeseries
- Annotations and curation
- Linting/formatting for extensions

## [0.2.19] - 2025-09-12

- Added unit locations spike sorting view
- Reworked context provider structure in preparation for moving plugins to figpack extensions
- Moved franklab view to franklab_extension package
- Removed extension registry (no longer needed)
- Added support for editing figures - annotations, curations, etc
- Created SortingCuration view
- Created figpack_experimental extension for experimental views (editable notes view)
- Created figpack_nwb extension for viewing NWB items - starting with PlaneSegmentation
- Cachebust for cases where we know data may change (e.g., annotations)
- Build wheels for figpack extensions and host them on github pages, with extensions cli for managing installs
- Created figpack_spike_sorting extension - ported code from plugin package
- Created figpack_spike_sorting on pypi

## [0.2.15] - 2025-09-08
- Support for Zarr v3 in addition to v2.
