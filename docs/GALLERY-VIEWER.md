# Gallery order and artwork viewer

The Works gallery always sorts by artwork year, newest first. There is no sort selector. Server reads order by numeric year descending; compatibility reads sort before slicing pages. Cards now follow a responsive row-based grid, left to right and then down, so visual reading order follows the query order. Covers fit completely within uniform frames.

The detail dialog uses more screen space and gives the viewer a larger share of the width. A tall main photo remains fully contained at its natural aspect ratio. Thumbnails and manual navigation share one compact row. On desktop, artwork information sits in a narrower column beside it. On mobile, the entire viewer comes before the information. No extra full-size photo appears below the description. Single-image works omit unnecessary navigation.

Selecting a thumbnail, Previous/Next, or the Left/Right/Home/End keys changes the active image. There is no autoplay. Only the active display image is mounted, and thumbnails use small/thumbnail variants where available. Reopening another work starts at that work's cover.

The Shreya portrait and presentation photo were checked at 1440×960, 1280×640 and 390×844. Image bounds stay within both the frame and visible modal body, and the rendered aspect ratio matches the source. The main image measured about 728px tall at 1440×960, versus 528px in the earlier viewer. See viewer-fit-results.json and screenshots/shreya-viewer-1440-1.png.

## Full-screen image inspection

Click the main detail image or its expand control to open a full-viewport native dialog. The original is fetched on demand, with fallback to the display variant. The image initially fits completely. Zoom ranges from 1x to 8x; use +/-, mouse wheel, double click or mobile pinch. Drag to pan, and Fit or 0 to reset. Left/Right select another photo at fit scale and pan when zoomed. Escape/Close returns to the unchanged detail, restoring focus. Each newly selected photo resets zoom.

Automated Chromium checks cover wheel zoom, pan, Escape/focus restoration, viewport fit and mobile two-finger zoom in/out without page zoom. See multi-image-ui-results.json and tests/helpers/verify-fullscreen.cjs. Mobile results use device emulation.
