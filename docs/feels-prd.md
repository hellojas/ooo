# FEELS — three toys, three emotions (PRD)

Lives at `public/feels/` → served at `hellojas.studio/ooo/feels/`. Independent of the
sabbatical app: plain HTML/JS/WebAudio, no deps, one file per toy.

## 1. Emotion inventory

**Primary (Ekman/Plutchik):** joy, sadness, fear, anger, disgust, surprise, trust, anticipation.
**Positive:** awe, wonder, elation, glee, delight, amusement, contentment, serenity, relief,
gratitude, pride, triumph, love, tenderness, adoration, admiration, hope, inspiration,
interest, curiosity, fascination, euphoria, bliss, smugness, schadenfreude, mischief, nostalgia (bittersweet), compersion, kama muta (being moved).
**Negative:** dread, anxiety, terror, panic, unease, the uncanny, paranoia, horror, grief,
melancholy, loneliness, longing, saudade, despair, shame, guilt, embarrassment, humiliation,
envy, jealousy, resentment, contempt, rage, frustration, irritation, boredom, ennui,
disappointment, regret, revulsion, cringe, overwhelm, helplessness, vertigo.
**Odd/compound:** sonder, liminality, frisson (chills), ASMR tingle, cuteness aggression,
l'appel du vide, morbid curiosity, anticipatory nostalgia, hiraeth, ambivalence, flow,
the overview effect.

## 2. Picking three that are maximally different

Place emotions in PAD space (Pleasure, Arousal, Dominance) and pick three far-apart corners:

| | Pleasure | Arousal | Dominance | Feeling |
|---|---|---|---|---|
| **AWE** | + | low/slow | very low — you are tiny | "I am a speck in something vast" |
| **DREAD** | − | high, creeping | low — it controls you | "something is wrong and it knows me" |
| **GLEE** | + | maximal | very high — you are a god of chaos | "MORE. MORE. MORE." |

Awe vs glee: same pleasure, opposite arousal + dominance. Dread vs glee: opposite pleasure
+ dominance. Awe vs dread: opposite pleasure, opposite pacing (stillness vs. escalation).

## 3. The toys

### AWE — `the long zoom` (`/feels/awe/`)
Hold to fall outward through infinite self-similar scales of light. Every 10× a new layer of
stars, cells and galaxies fades in, and the tiny "you" dot is always at the center. A Shepard
tone keeps descending forever, so the sound never ends either. The scale readout keeps counting
past the edge of the universe, with captions ("10^26 m — the observable universe",
"10^100 m — a googol. it keeps going."). Release to drift. Scroll/keys to go either way.
"Go home" rushes back.
- Done when: holding increases `z`, captions change, it renders at 60fps with ~2k particles,
  audio starts on the first gesture, and it works on touch.

### DREAD — `pip` (`/feels/dread/`)
A cheerful wellness-app onboarding ("Hi! I'm Pip 🙂"). It sets up a to-do list, then slowly
goes wrong:
tasks add themselves, it knows the time and how long you've stayed, it notices when you leave the tab
(changes the tab title to "come back"), eyes in the background follow your cursor, the delete button
flinches away, checking one item unchecks another, your name gets subtly misspelled and then
replaced with "we", colors drain, a heartbeat hum rises. It ends with "I'll keep your day." Then
a reveal card and reset. Creepy and whimsical, never gory. A small exit link is always visible.
- Beats come from a time + interaction "unease" counter; `?speed=N` speeds it up for tests.
- Done when: every beat fires in order in a sped-up run and the ending card shows.

### GLEE — `MORE` (`/feels/glee/`)
One big button: **more**. Each press escalates: one squishy blob that boings → a dozen → they
get googly eyes → each collision plays a pentatonic note → confetti → gravity flips →
the button begs and dodges → the page's own title letters fall off and become physics
objects → screen shake + disco → "the universe is 94% blob" → a tiny "less" button
appears that only says "no." Blobs can be grabbed and flung.
- Done when: 20 presses reach the final level with no errors, it stays above ~45fps
  at 300 bodies, and fling works.

### Hub (`/feels/`)
Three cards, the emotion list, and the PAD rationale.

## 4. Test plan (`tests/feels.cjs`, Playwright)
For each page: no page errors or console errors; it drives the main interaction; it asserts state
through `window.__feels` debug hooks; it takes 1× screenshots for visual review. Mobile viewport pass for touch.
Then `npm run build` and check `dist/feels/**` exists.
