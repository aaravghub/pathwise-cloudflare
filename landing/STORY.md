# STORY - Pathwise

Thread: the phone running Pathwise. One CSS 3D phone holds real screenshots of the app (demo student, light mode). It stays on stage and every act changes what it shows or how it turns: it comes forward, slides in, turns upright, flips open into the grade table, hands its screens to a sideways track, and ends small between the two buttons.
Audience: college readers who want to see what a student built and try it without an account; South Brunswick High School students who want to sign in with Genesis.
Promise: a student built a real tool that classmates use, and you can try it right now.
Palette: bg #EEF4F1 (dark #0C110F), ink #0F1714 (dark #EDF1EF), accent #3DD6A0 on data only, accent-ink #1F7A58, block pages #1F7A58 with white ink. Tokens in DESIGN.md.
Type: Instrument Serif / Instrument Sans

Layout rule for every act: copy starts on the 42vw text axis; the phone lives in the 0 to 42vw zone. Text never sits on a screenshot.

## Act 0 - Loader
Beat: anticipation, short. The app's own mark, then straight into the story.
Visual: the bg colour, the green Pathwise app mark and the wordmark "Pathwise" in Instrument Serif at title size, centred. A 1px ink hairline under it fills with real load progress (fonts and the first three screenshots decoded). No spinner, no percentage glow.
Motion: loader. The wordmark wipes in from the left through a clip mask; the hairline fills left to right; the loader slides off to the left as the hero arrives. 12 s failsafe removes it.
Copy: Pathwise

## Act 1 - Hook (hero)
Beat: "a student made this, and it is real." Calm, confident, readable in the first three seconds.
Visual: the giant "Pathwise" display word (aria-hidden) across the top. Below it, the phone in the left zone showing today.png: "Good morning, Demo.", the big "A day", the clock and "In class: World History". The headline, sub and both buttons sit on the text axis to the right. The phone leans a few degrees toward the cursor.
Motion: three-hero + split-text. The phone starts small and deep in perspective and comes forward to full size (depth). On scroll the "Pathwise" letters split apart sideways, left half to the left and right half to the right, opening the way into the story. Mouse tilt on the phone from here to the end.
Copy: Pathwise, made by a student for students. (the visible h1; it names the business, ruled by the coordinator over the 32-character limit) / Pathwise reads Genesis and shows South Brunswick students their A/B-day schedule, every marking period, what-if grades and a planner. / Buttons: "Try the demo" (/app?demo=1, no login) and "Sign in with Genesis" (/app). / Not visible: the spec's sentence "Pathwise: grades and schedule for South Brunswick students, built by a student." goes in `<title>` and the meta description.

## Act 2 - The worry
Beat: the honest reason it exists. Unease, then relief.
Visual: the phone enters from the left edge showing signin.png: "Sign in with Genesis", the South Brunswick High School picker, the username and password fields, "Sign in" and "Use the demo student". On the text axis: the worry line large, a short paragraph, then the two safety lines as a small two-row board with hairlines between rows.
Motion: the phone slides in from the left (x) with a slight turn that settles flat as it lands. The worry line fills word by word from pale to full ink as you scroll, so reading speed follows the scroll.
Copy: Is someone stealing my login? / That's what I wondered every time I checked my GPA. I didn't feel safe typing my Genesis password into other grade apps. So I built Pathwise to handle it plainly. / Safety board, verbatim: "The Genesis password is never saved on Pathwise's server. It is used to sign in to Genesis." and "To stay signed in, the browser holds an encrypted token (AES-GCM) that only the Pathwise server can open. It expires, and tampering voids it."

## Act 3 - Today
Beat: the everyday use. "Oh, that's the thing I check between classes."
Visual: the phone shows today.png cropped to the A-day card: the big green "A day", "Right now 10:33:37 AM", "In class: World History", "22 min left · Room 220 · Sample Teacher · Next: Computer Science at 11:00" and the green progress bar. Copy on the text axis.
Motion: the phone starts turned about -12 degrees and rotates upright (rotate Z) as the act pins, the way you turn your phone to read it. The class progress bar under "In class" fills to its real 52% as it lands.
Copy: A day or B day? / Pathwise tells you which day it is, the class you're in right now, how long is left, the room, and what's next.

## Act 4 - What do I need?
Beat: the question that started it. Curiosity, then a clear answer.
Visual: the phone shows whatif.png at the "Tests · 50%" card: Test 1 with the "edited · was 94/100" tag now at 100/100 and 100.0%, Test 2 at 88, Test 3 at 91, and the weights row (Homework 20 %, Classwork 10 %) above. Beside it on the text axis, three small score cards stack: 94, then 97, then 100.
Motion: the score cards rise into a stack (y), each earlier card scaling down a little as the next lands. The edited score on the caption counts up from 94 to 100, digits rolling vertically, in step with the stack.
Copy: What do I need on the next test? / Type in a score you might get and your class grade updates right away, using the class weights from Genesis. You find out what you need before the test, not after the report card.

## Act 5 - The big moment
Beat: the reveal. "Every marking period at once."
Visual: the full-colour block page (#1F7A58, white ink). The phone turns over and its back face becomes mpgrid.png opened wide: the table "Class, MP1, MP2, MP3, MP4" with Art Foundations 94 A then 95 A, Biology I 91 A- then 94 A, Computer Science 95 A then 97 A, English 10 90 A- then 92 A-, MP3 and MP4 shown as dashes, and the current MP2 column highlighted. Above the table: the MP1, MP2 and Year (combined) tabs with MP1 selected, and the cards "GPA (MP1) 3.67" and "GPA with what-ifs" (a dash).
Motion: the phone flips on the Y axis (rotateY 0 to 180 degrees) as the act pins, and on the far side it widens from phone width into the full grid; the MP1 to MP4 columns slide out sideways from behind the class names, one after another, as if the phone unfolded into a report card.
Copy: Every marking period at once. / MP1 to MP4 side by side for every class, with your GPA on top for each marking period or the whole year. One table instead of checking each marking period on its own.

## Act 6 - Where to next
Beat: looking ahead. From "how am I doing" to "where am I going".
Visual: a pinned row of three panels that travels sideways. Each panel has a big number, a serif title, one line of copy, and its screenshot in a phone frame beside it, never under the text. 01 planner.png: "Course planner", "I want to go into Computer Science", "Targets: Rutgers University", "Take next year (grade 11)" with Honors Spanish III and Advanced Geometry. 02 colleges.png: "Colleges", search, "Add a college", "Good chances (7)", Arizona State with "Typical admitted GPA about 3.4". 03 clubs.png: "Clubs at your school", South Brunswick High School, "5 clubs matched to Computer Science", Computer Science Club and Girls Who Code tagged "Matches your goal".
Motion: vertical scroll drives the track left (horizontal track, 01 to 03). Inside each panel the screenshot drifts slightly against the track, and the panel's title and line wipe in from the left as the panel reaches the axis.
Copy: Where am I going next? / I couldn't keep colleges, clubs and next year's classes in one place, so they're in Pathwise now. / 01 Course planner: ranks next year's classes using your grades, GPA and target colleges. / 02 Colleges: search, save your list, and see rough GPA ranges. They're estimates, not admissions predictions. / 03 Clubs: South Brunswick clubs, sorted by what you want to study.

## Act 7 - Close (CTA)
Beat: decision. The story ends where the app begins.
Visual: back on the light bg. The phone returns to its hero state (today.png) and shrinks to sit between the two buttons, the app at the size you'd actually hold it. Above it, the closing line. Below, the footer with the credit link.
Motion: the phone scales down from stage size to hand size (scale) and settles centred; the closing line wipes in from the left; the mouse tilt keeps working on the small phone. Buttons are plain, no magnetic pull.
Copy: Built for Neighborhood Hacks. / It didn't win. Hundreds of students use it now. / Buttons: "Try the demo" (/app?demo=1) and "Sign in with Genesis" (/app). / Footer: "Built by Aarav Gupta" linking to https://aaravgupta.me (no nofollow).

## Facts used (source for each)
- Pathwise is a student-built app for South Brunswick High School that reads Genesis - BRIEF.md ("Pathwise, a student-built app for South Brunswick High School. It reads Genesis...")
- Features: A/B-day schedule, MP1 to MP4 grades, what-if grades, course, college and club planner - BRIEF.md, and the screenshots in public/landing/img/
- Other grade apps did not feel safe to type a Genesis password into - BRIEF.md ("it was difficult and unsafe to use other things like gradescount"); no other app is named on the page
- Worry about credentials being stolen when checking GPA; not knowing the grade needed for the next class; no place to organise colleges and clubs - BRIEF.md (the user's own sentence)
- Built for Neighborhood Hacks; it didn't win - BRIEF.md ("it didn't win")
- Hundreds of students use it - BRIEF.md ("100s of students use it"); the only usage figure on the page
- The Genesis password is never saved on Pathwise's server and is used to sign in to Genesis - functions/api/login.js and lib/genesis.js (the password goes only to `g.login()`, which posts it to Genesis's j_security_check, and to `seal()`; the server returns only the sealed token as `data.session` and stores no copy)
- The browser holds an AES-GCM encrypted token only the server can open; it expires; tampering voids it - lib/session.js (`seal()` encrypts with AES-GCM under SESSION_SECRET or a server-held key, `exp` = 30 days; `credentials()` rejects expired tokens and treats a failed decrypt as signed out)
- GPA card per marking period above the MP table ("GPA (MP1) 3.67", tabs MP1, MP2, Year (combined)), MP2 the current period - public/landing/img/mpgrid.png (demo student)
- Demo link /app?demo=1 and sign-in at /app - docs/superpowers/specs/2026-12-09-landing-design.md (Decided structure)
- Credit "Built by Aarav Gupta" to https://aaravgupta.me - BRIEF.md (Credit)
