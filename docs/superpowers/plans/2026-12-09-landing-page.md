# Pathwise Landing Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put a scroll-driven, student-built-story landing page at `/` and move the app to `/app`. Returning users are forwarded to the app, and first-time visitors see the story.

**Architecture:**
- Static files in `public/`. No build step (`pages_build_output_dir = ./public`).
- The landing page is `public/index.html` plus `public/landing/` (css, js, img).
- GSAP, ScrollTrigger and Lenis are self-hosted in `public/js/vendor/`.
- The app moves unchanged to `public/app/index.html`.
- Cinematic process files live in `landing/` (not published). The gate runs on a temporary folder assembled from them plus the built page.

**Tech Stack:** HTML/CSS/JS, GSAP 3 + ScrollTrigger, Lenis, Playwright (local `qa.mjs`), Figma MCP, Cloudflare Pages Functions (unchanged).

**Spec:** `docs/superpowers/specs/2026-12-09-landing-design.md`

## Global Constraints
- **Imagery:** real app screenshots only, from the demo student. No stock photos, no real grades.
- **Look:** Instrument Serif and Instrument Sans, the app's green accent, flat tinted surfaces. No gradient orbs, glows, neon, blobs or mesh gradients.
- **Readability:** no text over screenshots. Body text at least 4.5:1 against the actual background, in light and dark.
- **Light is the default theme.** `[data-theme-toggle]` in the nav; the choice is saved in `localStorage('theme')`.
- **Safety copy, exactly these claims:**
  - "Your Genesis password is never saved on Pathwise's server."
  - "Staying signed in uses an encrypted token that only Pathwise can open, and it expires."
- **Numbers:** "hundreds of students" is the only usage figure. Neighborhood Hacks is named, and no placement is claimed.
- **Footer:** `<a href="https://aaravgupta.me">Built by Aarav Gupta</a>`, without nofollow.
- **No CDN.** Vendor files are self-hosted.
- **Reduced motion:** static end states.

## Review Focus
1. **A returning visitor opens `/`** → forwarded to `/app` before the page draws (no flash), whether signed in or not. Test: Task 1 redirect test.
2. **`/?story` is opened by a returning user** → the landing page shows and no forward happens. Test: Task 1.
3. **"Try the demo" is clicked by someone never signed in** → `/app?demo=1` opens the demo student, and later visits to `/` forward to `/app`. Test: Task 1.
4. **The app's absolute asset paths** (`/connector.js`, `ladder.js`, `/api/*`) work from `/app/`. Test: Task 1 checks the console for 404s and that sign-in still posts to `/api/login`.
5. **Phone at 390px with reduced motion** → no horizontal overflow and no text covered. Test: Task 6 QA.

---

### Task 1: Move app to /app, forwarding and demo link
**Files:**
- Move: `public/index.html` to `public/app/index.html`.
- Modify: in `public/app/index.html`, fix relative asset paths so they are absolute.
- Modify: the app's boot sets `localStorage['pathwise:seen-app']='1'`.
- Modify: `?demo=1` runs the existing `case'demo'` path once, then removes the query.
- Modify: add an "About Pathwise" link to `/?story` in the app footer.
- Create: a stub `public/index.html` whose first `<head>` script is the forward:
  - `if(!/[?&]story\b/.test(location.search)&&(localStorage.getItem('pathwise:seen-app')||localStorage.getItem('pathwise:v2')))location.replace('/app'+location.hash)`
- Modify: `public/sitemap.xml` lists `/` and `/app`.
- Modify: `.github/workflows/pages.yml` needs no change (it uploads `public`).

- [ ] **Step 1:** Write `landing/tests/redirect.spec.mjs` (Playwright against `serve public`). Each case asserts the final URL:
  - fresh visit to `/` stays on `/`;
  - with `pathwise:seen-app` set, `/` lands on `/app`;
  - with it set, `/?story` stays on `/`;
  - `/app?demo=1` ends with demo state (`S.demo===1`) and the URL `/app`;
  - no console 404s on `/app`.
- [ ] **Step 2:** Run it. Expect it to fail (no `/app`).
- [ ] **Step 3:** Make the moves and edits above.
- [ ] **Step 4:** Run it. Expect a pass.
- [ ] **Step 5:** Commit: "Move app to /app; forward returning users; demo link".

### Task 2: Screenshots, research and design system
**Files:**
- Create:
  - `public/landing/img/*.png` (2x screenshots, at least 1600px wide);
  - `landing/INSPIRATION.md`;
  - `landing/DESIGN.md`.

- [ ] **Step 1:** Capture 7 shots of the demo student at 2x into `public/landing/img/`:
  - `signin` (sign-in screen);
  - `today` (schedule with the current class);
  - `whatif` (an edited 0 to 100 chip);
  - `mpgrid` (MP1 to MP4 table with Year);
  - `planner` (course planner);
  - `colleges`;
  - `clubs`.
- [ ] **Step 2:** Look at a contact sheet. Re-shoot any shot with clipped UI or real names.
- [ ] **Step 3:** 21st.dev, in the browser: choose at least 2 references (a phone-mockup scroll story and a split-word hero), plus 1 more. Write INSPIRATION.md with URL and `Take:` lines.
- [ ] **Step 4:** Draw colour from `design-taste-frontend`, keeping the app's palette. Take type and spacing from `impeccable`. Sample the page background from a quantised palette of the screenshots. Write DESIGN.md with light and dark tokens and name both skills.

### Task 3: Story and motion map
**Files:** create `landing/STORY.md` from the skill template, and `landing/MOTION-MAP.md`.
- [ ] **STORY.md:** `Thread:` "the phone running Pathwise". 7 acts as in the spec, each with Beat, Visual, Motion and Copy.
- [ ] **MOTION-MAP.md:**
  - Axes in order: depth/zoom (hero), x from the left (worry), rotate Z (today), y with a counter (what-if), rotate Y 3D flip (MP grid), horizontal track (planner), scale (end).
  - Mouse tilt on the phone.
  - At most 40% y.
  - Invoke each named motion skill before building its act.

### Task 4: Figma frames
**Files:** create `landing/FIGMA.md`.
- [ ] Load `figma:figma-use`. Create the file, add the DESIGN tokens as variables (light and dark), and build 7 act frames at 1440 and 390 with real screenshots and copy. Annotate the motion.
- [ ] Show the user. Get a yes. Write the URL and node ids in FIGMA.md.
- [ ] If Starter-plan limits block the calls: tell the user, and stop for their call.

### Task 5: Build the page
**Files:**
- Create: `public/landing/landing.css`, `public/landing/landing.js`, `public/js/vendor/{gsap,ScrollTrigger,lenis}.min.js`, `public/404.html`.
- Modify: `public/index.html` (the full page, keeping the Task 1 forward script first).
- [ ] Build act by act from the Figma frames and `references/motion-recipes.md`:
  - loader, progress bar and hide-on-down nav;
  - one scene-state function for the phone, fed by each pin's `onUpdate`.
- [ ] SEO:
  - h1 "Pathwise: grades and schedule for South Brunswick students, built by a student";
  - description, canonical `/`, `og:image` (`today` shot), JSON-LD SoftwareApplication with author Person.
- [ ] Both buttons go to `/app?demo=1` and `/app`.

### Task 6: QA and gate
- [ ] After each act: `node "<skill>/scripts/qa.mjs" http://localhost:4173/ landing/qa`. Look at the shots in both themes, on desktop and phone.
- [ ] Numeric checks:
  - no trigger starts after its pin ends;
  - the background is calm;
  - contrast is at least 4.5:1.
- [ ] `impeccable` polish, then `animation-quality-gate`.
- [ ] Gate: assemble a temporary folder (the `landing/*.md`, `landing/qa`, `public/index.html`, `public/landing/img`). Run `python "<skill>/scripts/gate.py" <tmp>` until `GATE: PASS`.
- [ ] Commit, push and open a PR. Merge only on "Merge it".
