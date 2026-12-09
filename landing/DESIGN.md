# Design system: Pathwise landing page

## Sources
- **Direction (design-taste-frontend):** `draw.mjs --sector education --keep palette,type --have product-ui --direction editorial-report`, "The printed annual".
  - Kept: the 42% text axis; alternating text pages and full-colour pages; the class list set as a board of rows; figures written inside a sentence; contact as the display line in the footer.
  - Overridden:
    - The dealt photographs: the user asked for real app screenshots only.
    - The "slow crossfade" motion: the cinematic brief sets the motion (see MOTION-MAP.md).
  - Idea: **On this page, the student's own report card (the MP1 to MP4 grade row from Genesis) becomes the printed annual's tables and figures.** Competitor test: a generic grade app has no MP1 to MP4 South Brunswick report card built by a student, so the sentence fails for it.
- **Palette (design-taste-frontend, `--keep palette`):** the app's own tokens from `public/app/index.html` ("Restyle: flat surfaces…"), so the landing page and the app read as one product.
- **Type and spacing (impeccable `typeset` and `layout`):** brand families kept. Five role steps with fluid `clamp()`, a 45 to 75ch measure, `text-wrap: balance` on headings and `pretty` on body.

## Colour tokens
The accent is `--acc: #3DD6A0`, the same in light and dark. Every tint mixes from it, as in the app.

| Role | Light (default) | Dark |
|---|---|---|
| bg | `color-mix(in srgb, #3DD6A0 7%, #F6F7F6)` ≈ #EEF4F1 | `color-mix(in srgb, #3DD6A0 4%, #0A0C0B)` ≈ #0C110F |
| surface | #FFFFFF | `color-mix(in srgb, #3DD6A0 3%, #121514)` ≈ #131816 |
| panel (colour pages) | `color-mix(in srgb, #3DD6A0 12%, #F3F5F4)` ≈ #E4F1EB | `color-mix(in srgb, #3DD6A0 10%, #161A18)` ≈ #1A2620 |
| text (ink) | `color-mix(in srgb, #3DD6A0 8%, #0E1210)` ≈ #0F1714 | #EDF1EF |
| muted | `color-mix(in srgb, #3DD6A0 10%, #565E5A)` ≈ #546560 | #A4ACA8 |
| line | `color-mix(in srgb, #3DD6A0 14%, #E2E5E3)` | `color-mix(in srgb, #3DD6A0 8%, #252A28)` |
| accent | #3DD6A0 (data only: grades, the current class, GPA) | #3DD6A0 |
| accent-ink (accent as text) | `color-mix(in srgb, #3DD6A0 48%, #06291C)` ≈ #1F7A58 | `color-mix(in srgb, #3DD6A0 85%, #fff)` |
| primary (buttons) | `color-mix(in srgb, #3DD6A0 12%, #121614)`, text #fff | #EDF1EF, text #0A0C0B |
| block (full-colour pages) | #1F7A58 ground, #FFFFFF ink | #3DD6A0 ground, #06291C ink |

Contrast targets (checked in QA against the real backgrounds):
- ink and muted on bg: at least 4.5:1 (ink is about 15:1, muted about 5.4:1);
- white on the #1F7A58 block: about 5.3:1;
- #06291C on the #3DD6A0 block: about 8.9:1.

### Background sampled from the screenshots
`img/*.png` were quantised to 10 colours (PIL `quantize`). The result is filled in under "Sampled colours" after the shots are taken. The page background stays the single `bg` token above; the screenshots are the app's own surfaces, so their colours already match it.

Sampled colours (10, by area): #FFFFFF, #EBF5F0, #E0F1EA, #E7F5EF, #FCFEFD, #E9FAF3, #C5D2CC, #C6D3CD, #9BADA4, #E4F1EA. The page `bg` (≈ #EEF4F1) sits inside this family (#EBF5F0 / #E7F5EF), so the screenshots read as part of the page, not pasted on. Dark mode keeps the app's dark tokens; the screenshots stay light (they are the app in light mode) and sit on a `surface` card so they read as a device.

## Type (impeccable typeset)
Families:
- **Display:** Instrument Serif 400 (and italic for one emphasised word per act).
- **Text:** Instrument Sans 400, 500 and 600.
- **Loading:** Google Fonts with `display=swap`. Fallbacks are Georgia (serif) and system-ui (sans).

| Role | Size | Leading | Tracking | Use |
|---|---|---|---|---|
| display | `clamp(64px, 11vw, 200px)` (≥ 9vw on desktop) | 0.9 | -0.02em | the "Pathwise" art, split letters (aria-hidden) |
| title | `clamp(36px, 5vw, 76px)` | 1.02 | -0.015em | act headings, starting on the axis |
| statement | `clamp(24px, 3vw, 40px)` | 1.18 | -0.01em | worry lines, figures in a sentence |
| body | `clamp(17px, 1.15vw, 19px)` | 1.55 | 0 | paragraphs, 34 to 60ch |
| small | 14px (13px floor) | 1.45 | 0.01em | notes and captions beside the screenshots |

- Numbers use `font-variant-numeric: tabular-nums lining-nums`.
- Headings are in sentence case.
- The real `<h1>` uses the title role. The display word is decorative.

## Spacing and layout (impeccable layout)
- **Base:** 8px. Scale: 4, 8, 12, 16, 24, 32, 48, 72, 120, 160.
- **Margins:** `clamp(16px, 4vw, 48px)`.
- **Text axis:** headings start at 42vw on screens wider than 900px. The 0 to 42vw zone holds the phone or small notes. On phones it collapses to the margin.
- **Act padding:** `clamp(96px, 14vh, 160px)` top and bottom.
- **Radius:** 16px (the app's `--r`) for the phone screen and the buttons. One button shape across the page.
- **Hairlines:** only inside the board rows and the phone frame. Elsewhere, space or a change of ground separates.
