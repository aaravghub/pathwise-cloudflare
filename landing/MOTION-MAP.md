# MOTION-MAP - Pathwise

Thread: the phone running Pathwise. Every row says what the motion explains, not only what moves.

| Act | Primary axis | Secondary | Skills invoked | What moves |
|---|---|---|---|---|
| 0 Loader | clip | x | masked-reveal, gsap-timeline | the wordmark wipes in left to right through a clip mask and the hairline fills with real load progress = the app is getting ready, nothing fake; the loader leaves to the left = the story starts reading left to right |
| 1 Hero | z | mouse, x | gsap-scrolltrigger, gsap-plugins, add-mouse-driven-orbit | the phone comes forward from deep perspective to full size = this is a real app, put in front of you; the "Pathwise" letters split apart sideways on scroll = the name opens up into the story; the phone leans toward the cursor (damped pointer target, small unequal rotateX/rotateY) = it is a live object you can handle, not a poster |
| 2 The worry | x | clip, rot | gsap-scrolltrigger, scroll-scrubbed-word-reveal | the phone slides in from the left onto the sign-in screen and its slight turn settles flat = the worry arrives, then the login screen sits still and plain; "Is someone stealing my login?" fills pale to full ink word by word with scroll = you read the worry at your own pace, then the two safety rows land fully readable |
| 3 Today | rot | clip | gsap-timeline, masked-reveal | the phone rotates upright (rotate Z, -12 to 0 degrees) = picking up your phone between classes to check today; the class progress bar fills to 52% (scaleX) = how much of World History is left, at a glance |
| 4 What do I need? | y | z | gsap-scrolltrigger, gsap-utils | the score cards 94, 97, 100 rise into a stack and each earlier card scales back = trying one score after another; the edited test score rolls up from 94 to 100 (mapRange from scroll progress) = the grade answers as you change the score |
| 5 The big moment | rot | x, z | gsap-timeline, gsap-plugins, scroll-scrubbed-object-handoff | the phone flips on the Y axis (0 to 180 degrees) and opens into the MP1 to MP4 grid = every marking period at once; the MP columns slide out sideways from behind the class names in order = the year laid out left to right as one report card; the same phone object carries through (handoff from one measured rect to the next, all from one scroll progress) so it reads as the same app, not a new picture |
| 6 Where to next | x | clip | horizontal-scroll-scenes, gsap-scrolltrigger, masked-reveal | vertical scroll drives the track left through 01 Course planner, 02 Colleges, 03 Clubs = moving forward toward next year, college and clubs; each screenshot drifts slightly against the track = depth between panel and phone; each title wipes in from the left as it reaches the 42% axis = one plan at a time |
| 7 Close | z | mouse, clip | gsap-timeline, masked-reveal, add-mouse-driven-orbit | the phone scales down from stage size to hand size between the two buttons = the story is over and the real app is right here to open; the closing line wipes in from the left = "it didn't win, hundreds use it" read as one plain sentence; the tilt toward the cursor carries on = still the same live phone |

Deviation from the brief: none to the seven-act axis plan (z, x, rot, y, rot, x, z). Act 0 is added as its own row with `clip` because the gate reads every act row and `clip` differs from Act 1's `z`.

Notes for the build:
- Vertical budget (gate G16, max 40%): `y`/`yPercent` appears only in Act 4 (card stack and the rolling digits). Masked reveals in Acts 0, 3, 6 and 7 use `clipPath` or `xPercent`, not the skill's default `yPercent`, so the planned y share stays near 15%.
- Word reveal (Act 2) uses opacity only, no blur, so the hidden state stays crisp and the final state is normal text ("not readable" anti-goal).
- No glows, orbs, particles, blobs or atmosphere skills. No text over any screenshot: copy is always on the text axis or in its own panel column.
- One state owner for the phone: plain ScrollTriggers per act write progress; one function maps them to the phone's target (z, x, rotation, flip, scale) and one frame loop eases toward it, with the mouse tilt added on top (motion-recipes.md section 3).
- Reduced motion: no pin, no scrub, no tilt. Each act shows its end state: phone upright and flat with its screenshot, the MP grid already open, the three planner panels stacked, all copy fully inked.
