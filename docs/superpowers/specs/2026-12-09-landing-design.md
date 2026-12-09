# Pathwise landing page: design

## Intent
Pathwise is a student-built app for South Brunswick High School. It reads Genesis and shows your A/B-day schedule, every marking period's grades, what-if grades and a course, college and club planner. The landing page tells the story of why a student built it, so that:
- **colleges** come away with "a student built a real tool classmates use" and can try it with the demo student;
- **students** can sign in with Genesis.

## Story (the user's words, lightly edited)
- **Problem:** checking your GPA meant wondering if your credentials were being stolen (other tools such as GradesCount felt hard to use and unsafe). You didn't know what grade you needed in the next class. There was no single place to organize colleges, clubs and what to do to get where you want to go.
- **Built:** for Neighborhood Hacks. It didn't win.
- **Now:** hundreds of students use it.

## Safety claim (checked in the code, use only this)
- The Genesis password is never saved on Pathwise's server. It is used to sign in to Genesis.
- To stay signed in, the browser holds an encrypted token (AES-GCM) that only the Pathwise server can open. It expires, and tampering voids it.
- The page makes no other security claim.

## Goals
- The student-built story leads.
- Two clear actions:
  - **Try the demo:** opens the app in demo mode, no login.
  - **Sign in with Genesis:** opens the app's sign-in.
- Readable in light (default) and dark.

## Non-goals
- No new app features.
- No accounts.
- No analytics.

## Anti-goals (the user's words: "too much AI look and not readable")
- No gradient orbs, glows, neon, blurred blobs or generic mesh gradients.
- No text over screenshots. Body text contrast is at least 4.5:1 against the actual background.
- No invented numbers. "Hundreds of students" is the user's own figure, and it is the only usage figure.

## Constraints
- **Imagery:** real app screenshots only, taken from the demo student so no real grades appear. No stock photos.
- **Look:** the same as the app. Instrument Serif and Instrument Sans, the app's green accent, flat tinted surfaces.
- **Motion:** in the middle between calm and wild:
  - mostly smooth;
  - screens come in from different sides;
  - the phone tilts slightly toward the mouse;
  - the headline splits apart;
  - one big moment: the phone flips into the MP1 to MP4 grid.
- **Speed:** runs on school Chromebooks and phones.
- **Vendor code:** self-hosted under `public/js/vendor/`. No CDN.
- **Credit:** footer link "Built by Aarav Gupta" to https://aaravgupta.me, without nofollow.
- **Reduced motion:** a static version of every act.

## Approaches
- **A. Plain HTML page in the current site. Picked by the user.**
  - GSAP with ScrollTrigger and Lenis.
  - The phone is real screenshots in a CSS 3D frame.
  - No build step, matching how the site already deploys (`pages_build_output_dir = ./public`).
- **B. A Three.js 3D phone model.** More realistic light, but about 600 KB more and slower on school laptops. Rejected.
- **A site framework such as Astro or Next.** Adds a build step the project doesn't have, for no visible gain. Dropped.

## Decided structure
- **Landing page:** `public/index.html`, so it opens at https://pathwiseweb.pages.dev/.
- **App:** moves to `public/app/index.html` (/app). The server functions don't change.
  - Anyone who has opened the app before is sent to `/app` before the landing page draws: signed in goes to their grades, signed out goes to the sign-in. The check is a localStorage flag `pathwise:seen-app`, set whenever the app opens, or existing app state in `pathwise:v2`. Only first-time visitors see the story.
  - `/?story` always shows the landing page, and the app links to it ("About Pathwise").
  - Old links keep working because `/` either shows the story or forwards.
  - The demo link is `/app?demo=1`, which the app must start in demo mode.
- **Planning files** for the cinematic process (BRIEF, INSPIRATION, DESIGN, STORY, MOTION-MAP, FIGMA, qa/) live in `landing/` so they aren't published. The gate runs on a folder built from those files plus `public/index.html`.
- **SEO** moves to the landing page: description, canonical `/`, Open Graph, and JSON-LD (SoftwareApplication with author Person). `/app` gets a canonical to itself. The sitemap lists both.

## Acts (draft; STORY.md refines them)
1. **Hero.**
   - Giant "Pathwise" art.
   - Real h1: "Pathwise: grades and schedule for South Brunswick students, built by a student."
   - The phone shows today's schedule.
   - Both buttons are here.
2. **The worry.** "Is someone stealing my login?" The phone slides in from the left to the sign-in screen, with the safety claim beside it.
3. **Today.** The A/B-day schedule screen rotates in, with the current class.
4. **What do I need?** What-if: a 0 edited to 100, and the grade climbs.
5. **The big moment.** The phone flips and opens into the MP1 to MP4 grid with the year GPA.
6. **Where to next.** The college, club and course planner screens slide across horizontally.
7. **Built for Neighborhood Hacks, used by hundreds.** Counter, then both buttons again, then the footer credit.

## Left to the builder
- Exact copy within these claims.
- Screenshot crops.
- Easing and timings.
- Type scale and spacing, from impeccable.
- Light and dark tokens, from the app plus design-taste-frontend.
