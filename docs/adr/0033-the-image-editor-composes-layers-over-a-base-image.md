# The image editor composes layers over a base image, and the saved area is the base image's

- Status: accepted
- Date: 2026-12-02
- Epic: #1717

The image editor stops being a retouching tool for one image and becomes a small composition tool: the **base image** is resized, cropped and transformed, and **layers** (added images, texts, rectangles and ellipses) are stacked above it. It is rebuilt as a Vue 2 component over a Konva module, the way the gallery panel is, and keeps its contract with the upload widget: `OpenEditor(next, abort, …)` mounts it, saving swaps the `File` in the queue, and the result is still a numbered copy that never replaces the original (ADR 0006).

## Decisions

- **The saved area is the base image's**, not the union of the layers. What a layer carries beyond it is cut off, and shown greyed in the editor so nobody is surprised. The base image's own drop shadow is the one exception: the saved area grows by the room it takes, with transparency. An explicit, resizable artboard was left out: it makes the base image one element among others, which is another product.
- **Resizing changes the saved size**, with the ratio locked by default, layers following proportionally, a ceiling of 4,000 px on the long side, and a warning, not a block, when enlarging past the original.
- **Corners and shadow are numbers, not presets.** Corner radius in px of the saved image, all four corners or each one, on the base image, added images and rectangles; it is capped at half the shortest side. A drop shadow (colour, x and y offset, blur) goes on every layer and on the base image.
- **Transparency decides the format.** Rounded corners, a shadow past the frame or a transparent background on a JPEG source need transparency, which JPEG cannot keep: the copy is saved as PNG, its label's extension changes with it, and the user is told. Without transparency the source type is kept, as today.
- **Fonts are served by the instance**, ~30 families grouped by style, and never fetched from a third-party CDN while a user designs. A text is rasterised into the image, so the font only has to exist in the editor. A catalogue of 1,500+ families was rejected: too heavy to host, and it would make a production tool depend on an external service for each of them.
- **Rotation is free, and on its own for each layer.** The base image turns by any angle from the transform tool (a slider and a field, besides the quarter turns): the saved area grows to the smallest rectangle that holds it, the empty corners are transparent (so the copy is a PNG, as for rounded corners), and the angle is one value always worked out from the image as it was before it, so changing it again does not make the area grow each time; any other action (quarter turn, mirror, resize, crop) makes the angle the new start. Every layer (text, image, shape) turns by its own handle on the canvas, which holds the straight angles, with the angle shown while it turns and in a field of the layers panel.
- **A crop can go past the image, and a colour can be translucent.** The selection of a crop may extend beyond the base image (holding at least a pixel of it, up to the 4,000 px ceiling) to take in empty room, which is transparent, so the copy is a PNG unless a background colour fills it. Colours are `#rrggbb`, or `#rrggbbaa` when the picker's opacity is under 1, for texts, shapes, shadows and the background; a translucent background does not count as filling what it covers.
- **A text is a box.** A new text starts in a box, half the width of the image. The handles of a text give it a width and a height, in which the words wrap and are aligned (left, centre, right, and top, middle, bottom once the box has a height) and never stretch the letters; one button gives back the room the words need. Every layer, text included, can have a drop shadow, which is cut at the edge of the image.
- **Tools kept and dropped.** Kept: resize, crop (free, 1:1, 4:3, 3:2, 16:9 and an orientation switch), transform (rotation, mirror), text, added image (from a file or from the gallery) with a layers panel for the order, rectangle and ellipse, corners, background colour, drop shadow, and the adjustments (black and white, brightness, contrast). Dropped: blur, pixelation, inversion; free drawing, stickers, frames, opening another base image. Merging layers is for later.
- **History is a stack of 50 steps** kept in the editing session's model, lost on close; resetting is itself undoable. A list of the steps to jump back to is for later and fits on the same model.
- **Not exposed through MCP.** The editor is a visual manipulation done in the browser; there is nothing for an assistant to read, and editing images from an assistant would be a writing tool on the gallery, which amends ADR 0012.

## Seams

The model of an editing session (layers and their order, history, the size and crop calculations, the choice of the saved format), as a module with no Konva in it; and the `OpenEditor` contract, with the canvas module replaced by a stub, since Jest runs in jsdom without a `canvas` package. How it looks (shadows, corners, fonts) is checked in the running app.

## Consequences

- A saved file can be larger than the base image (shadow) and can change type (PNG).
- The editor's state moves from one global object to a model, which is what makes undo and redo possible.
- The editor's translations and the hosted fonts are new assets to maintain.
