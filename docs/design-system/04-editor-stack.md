# Editor Stack

Technical documentation for the email editor (`packages/editor/`).

> **Tokens**: See [01-tokens.md](./01-tokens.md) for colors and typography.

## Technology Stack

| Technology             | Version | Usage                               |
| ---------------------- | ------- | ----------------------------------- |
| Knockout.js            | 3.5.0   | Data binding, MVVM                  |
| jQuery                 | 3.4.1   | DOM manipulation                    |
| jQuery UI              | 1.11.4  | Widgets (sortable, draggable, tabs) |
| Konva.js               | 9.x     | Image editor canvas                 |
| Vue                    | 2.6     | Image editor and gallery panel      |
| TinyMCE                | 4.5.8   | Rich text editing                   |
| @easylogic/colorpicker | -       | Color picker (new)                  |
| LESS                   | -       | Styling                             |
| Mosaico                | -       | Email template framework            |

## File Structure

```
packages/editor/src/
├── css/
│   ├── style_variables.less      # Tokens (references 01-tokens.md)
│   ├── style_mosaico.less        # Mosaico overrides
│   ├── badsender-topbar.less     # Toolbar
│   ├── badsender-editor.less     # Main editor
│   └── badsender-colorpicker.less
├── js/
│   ├── ext/
│   │   └── badsender-extensions.js
│   ├── bindings/
│   │   ├── image-editor.js       # Opens the image editor (OpenEditor)
│   │   ├── badsender-colorpicker.js
│   │   └── ...
│   ├── image-editor/             # Model and canvas of the image editor, no Vue
│   └── vue/components/image-editor/  # The image editor's screen
└── tmpl/
    └── main.tmpl.html
```

## CSS Variables Integration

The editor uses Vuetify CSS variables for theming:

```less
#toolbar {
  background: var(--v-primary-base);

  .ui-button:hover {
    background-color: var(--v-accent-base);
  }
}
```

Available variables: `--v-primary-base`, `--v-accent-base`, `--v-error-base`

## Special Components

### Image Editor

A Vue 2 dialog over a Konva canvas, opened by the upload widget (`bindings/image-editor.js`, `OpenEditor`) on an image that was picked or that is retouched from the gallery. Saving always adds a numbered copy. Decisions: [ADR 0033](../adr/0033-the-image-editor-composes-layers-over-a-base-image.md); vocabulary: [GLOSSARY.md](../../GLOSSARY.md).

- **Model** (`js/image-editor/`, no Konva, tested in Jest): `session.js` holds the state and the history (50 steps) and is made of one module per concern (`session-crop`, `session-layers`, `session-corners`, `session-tilt`, `session-shadow`, `session-background`, `session-adjust`); `matrix.js`, `crop.js`, `size.js`, `tilt.js`, `corners.js`, `shadow.js`, `adjust.js` are the calculations; `output-format.js` decides the type of the saved copy (a JPEG or WebP source becomes a PNG when the edit needs transparency); `fonts.js` is the catalogue of the hosted fonts.
- **Canvas** (`js/image-editor/canvas*.js`, Konva, checked in the running app): `canvas.js` is the one place that meets the Vue component; `canvas-scene.js` draws the image as it is shown and as it is saved, so that the two cannot differ.
- **Screen** (`js/vue/components/image-editor/`): `editor.js` and its template, the dock of tools (`dock.js`), the layers panel, and one `*-options` component per tool (crop, resize, transform, text, image, shape, corners, shadow, adjust, background). Colours go through `color-field.js`, which opens the shared colour picker with the company's colours.
- **Tools**: crop (free, 1:1, 4:3, 3:2, 16:9), resize (ratio locked by default), transform (quarter turns, any angle, mirror), text (about thirty hosted fonts), image (from a file or the gallery), rectangle and ellipse, rounded corners, drop shadow, black and white / brightness / contrast, background colour. Every layer can be moved, resized and turned on the canvas. Blur, pixelation and inversion are not offered.
- **Fonts** are served by the instance (`public/fonts/image-editor/`, see `LICENSES.md` there) and never fetched from a third party.
- **Accessibility**: a modal dialog that traps and restores the focus, closes with Escape, and can be used with the keyboard; checked against the Opquast rules in [the plan](../plans/image-editor-redesign.md).

### Color Picker

Two implementations (see DEBT-007):

- **New**: `badsender-colorpicker.js` (@easylogic/colorpicker)
- **Legacy**: `colorpicker.js` (evol-colorpicker, to deprecate)

### Image Gallery

`badsender-gallery.js`: Image selection with Mailing/Template tabs, lazy-loading.

## Email canvas and previews

The editor adds no space of its own around the email, on any side, in the desktop and mobile previews alike: what shows is what the template sends. Mosaico's own `padding` around the content stays removed.

### Image upload rules

One set, wherever the image enters (empty block, image in place, either gallery), in `bindings/upload-rules.js`:

| File                                                 | What happens                                              |
| ---------------------------------------------------- | --------------------------------------------------------- |
| JPG, PNG, GIF, WebP up to 1 MB                       | uploaded                                                  |
| over 1 MB, up to 10 MB                               | uploaded, warning toast with the file name and its weight |
| over 10 MB                                           | refused, error toast with the file name                   |
| anything else, SVG included (Gmail does not show it) | refused, error toast with the file name                   |

The weight is the one of the file sent, after the image editor. A GIF is never drawn on a canvas, so it keeps its animation. A new entry point takes these rules from the `fileupload` binding, never its own.

A warning or a refusal is a toast: the file's name as its title, one sentence under it. Under the upload zone, inside its frame, the « open the editor on every upload » preference keeps 10px above and below.

## Editor ↔ Vue App Communication

| Method      | Usage                    |
| ----------- | ------------------------ |
| URL params  | Mailing ID, user context |
| PostMessage | Iframe communication     |
| Server API  | Save, load               |

## Development Constraints

1. Use LESS variables from `style_variables.less`
2. Use CSS variables for theming (`var(--v-primary-base)`)
3. Use jQuery UI for interactive widgets
4. Use Knockout for data binding
5. Icons: Font Awesome 4.7 (current) → **Lucide** (target, see [01-tokens.md](./01-tokens.md#icons))

## Progressive Migration

When modifying existing Editor code, apply these migrations:

| Aspect     | Current      | Target        | Action                                        |
| ---------- | ------------ | ------------- | --------------------------------------------- |
| Icons      | `fa fa-*`    | Lucide        | Replace FA classes with Lucide SVG components |
| Colors     | Hardcoded    | CSS variables | Use `var(--v-*)`                              |
| Typography | Trebuchet MS | Inter         | Update font-family                            |

**Example - Icon migration:**

```html
<!-- Before (Font Awesome) -->
<i class="fa fa-save"></i>

<!-- After (Lucide - in Vue context) -->
<Save :size="16" />

<!-- After (Lucide - in Editor/Knockout context, use inline SVG) -->
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="16"
  height="16"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path
    d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"
  />
  <path d="M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7" />
  <path d="M7 3v4a1 1 0 0 0 1 1h7" />
</svg>
```

> **Note**: For the Editor (Knockout/jQuery), use inline SVGs copied from [lucide.dev](https://lucide.dev). For Vue, use `lucide-vue` components.

---

_Last updated: February 2026_
