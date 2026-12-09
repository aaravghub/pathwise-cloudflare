# Pathwise landing page: brief

- Q: What is the product?
  A: Pathwise, a student-built app for South Brunswick High School. It reads Genesis and shows the A/B-day schedule, MP1 to MP4 grades, what-if grades, and a course, college and club planner. Live at pathwiseweb.pages.dev.
- Q: Who should the page reach, and what should they do?
  A: "i want colleges and students to see and try". Colleges try the demo student; students sign in with Genesis.
- Q: What should a college reader come away with?
  A: "Student-built story": a student built a real tool that classmates use.
- Q: Why did you build it?
  A: "it was difficult and unsafe to use other things like gradescount and it was for neighborhood hacks". "I couldn't check my GPA safely without wondering if my credentials were being stolen. I didn't know how much grade I needed for the next class, and how to organize what colleges, clubs and what to do to go where."
- Q: How did it do at Neighborhood Hacks, and who uses it?
  A: "it didn't win but 100s of students use it".
- Q: What images can the page use?
  A: "only use real screenshots of the app, no need for real photos". Screenshots are taken from the demo student so no real grades appear.
- Q: Where should the page live?
  A: "a": the landing page at pathwiseweb.pages.dev, the app moves to /app, and signed-in users are forwarded to /app.
- Q: How much motion?
  A: "middle of calm and wild": mostly smooth, screens from different sides, a slight tilt toward the mouse, the headline splitting, and one big flip into the MP1 to MP4 grid.
- Q: What would make it a failure even if it works?
  A: "too much AI look and not readable".
- Q: Brand constraints?
  A: Proposed and not objected to: keep the app's look (Instrument Serif and Instrument Sans, the app's green accent, flat tinted surfaces).
- Q: Credit?
  A: Footer link "Built by Aarav Gupta" to https://aaravgupta.me (backlink, the user's standing request).

## Approaches offered
- **A.** A plain HTML page in the current site: GSAP with ScrollTrigger and Lenis, self-hosted; the phone is real screenshots in a CSS 3D frame. Picked: "a".
- **B.** A Three.js 3D phone model: more realistic, but heavier on school laptops.
- **Dropped:** a site framework (Astro or Next). It adds a build step the project doesn't have.

Full design: `docs/superpowers/specs/2026-12-09-landing-design.md`.

Approved: 2026-12-09 "Approved" (design doc incl. returning visitors forwarded to /app)
