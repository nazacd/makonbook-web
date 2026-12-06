# SATMAKON web design

The app at sat.makonbook.uz. One token set (`app/src/styles.css`), one radius
scale, one font. The phone app keeps its own design (MOBILE-DESIGN.md in
makonbook-mobile); the web no longer follows it.

## Principles
- **One brand colour, a few category colours.** SATMAKON purple (`primary`,
  #3E008E, from the logo) is for primary actions, the active nav item, links
  and counters. Each category (classes, mistakes, the week, vocabulary,
  scores…) has its own hue, used only faintly: a widget's top tint, its label
  and icon chip. Colour means something.
- **Big number, tiny label.** Metrics are a 26–60px bold number (`t-number`)
  beside a 10.5px uppercase label (`t-micro`).
- **Soft, rounded, flat.** White cards on a near-white canvas (`brand`), 1px
  borders (`line`), almost no shadows; radius 10 (nav rows, chips) · 12
  (controls, tiles) · 16 (cards) · 20 (panels, modals) · full (pills).
- **Floating chrome.** The sidebar is a rounded panel with an 8px margin;
  tests, drills and study drop the frame entirely.
- **The test screen stays Bluebook-like** (dashed rules, navigator pill,
  tools row) so test day feels familiar, in our purple.
- **Encouraging copy.** Second person, short, warm, a little witty; empty
  states say what will appear and how. Our own words always.
- **Skeletons match the final layout** (`Skeleton`, shimmer); motion is quick
  and subtle (150–300ms, `lift` on primary buttons, `rise`/`pop`/`fade`
  entrances) and off under reduced motion.

## Tokens
`brand` canvas · `surface` cards · `surface-2` inset (inputs, tiles,
segmented tracks) · `line`/`line-soft`/`line-strong` · `ink`/`ink-2`/`ink-3`
text · `title` page titles · `primary` (+`-hover`, `-deep`, `on-primary`) ·
`accent` (+`-tint`) · `good`/`watch`/`bad`/`info` (+`-tint`) and `fill-*` ·
category hues `orange amber green teal blue violet pink slate` · subjects
`math`/`english` (+`-tint`) · the test page's `paper`, `paper-2`, `bar`.
Light and dark both defined; never `dark:` variants.

## Type
Nunito everywhere (`@fontsource-variable/nunito`). Page titles 28–32px/600
with tight tracking (`PageHeader`); `t-title`…`t-caption` for the rest;
`t-micro` for labels; `t-number` for big figures.

## The dashboard's widgets
The dashboard is a designed page, not a widget board: Today's plan and Your
SAT always stay. The rest can be hidden from the Customise menu (a tick per
widget, this browser only); each row's grid fits what is left, and the
hidden ones are named in one quiet row at the bottom, so nothing feels
deleted. No dragging and no editor page.

## Seasons and Mako
The app wears the season (Tashkent's calendar: Dec–Feb winter, Mar–May
spring, Jun–Aug summer, Sep–Nov autumn), as the old MakonBook did. It stays
behind the cards, never over text: two soft colour washes (the season's
colours at a tenth to a third of their strength, lighter still in dark mode),
the season's drawing at the top right and bottom right of the student's
dashboard (a pomegranate branch and cotton in autumn, a blue dome and tandir
in winter, sumalak and tulips in spring, a grapevine and melons in summer;
all SATMAKON's own), and a few falling particles, fewer on other pages, none
on full-screen pages. Holidays (New Year, Navruz, 8 March, the Hayits,
Independence, Teachers' and Constitution Day) swap the particles and Mako's
greeting. Everything stops under reduced motion and with Profile →
"Seasonal effects" off; the washes stay, because they are the theme, not an
effect. The logo changes with the season too: the same shield, with frost,
a blossom sprig, a sun or chinar leaves beside it (pictures, not a drawn cap
on top), the shield itself never moved or resized.

**Winter dresses the frame.** In winter (with "Seasonal effects" on) the
sidebar row that is open wears snow: a cap along the top edge with icicles
hanging over the row, and a few faint snowflakes on its right, clear of the
count. The row under the pointer is frozen instead: a thin rim of snow along
its top and a few vector snowflakes at both edges, half cut off by them,
clear of the icon and the grip. Every flake is the classic six-armed kind
(V-branched, barred, ringed or a star), never feathery frost. The
shield is frozen solid for the season: its gaps turned to frosted ice, snow
heaped on top and icicles below. The profile's cards wear the same rim and
a cluster of those snowflakes in a corner. Snow falls lightly inside the
sidebar, and one's own avatar has a ring of frost with snow heaped on top.
In the festive weeks (1 December to 14 January) the open row also carries a
sprig of holly and the shield wears a Santa hat on its top-left corner (a
picture laid over the shield, never baked into it). The collapsed sidebar
and the phone's tabs keep the cap only. All SATMAKON's own drawings, in its
purple, not a copy of anyone's.

**Covers.** Cards that are all alike in content (the mock tests) are told
apart by pictures, not by more figures: a cover on SATMAKON purple with one
study object lit softly (a stopwatch, a calculator, a path up a hill), the
title in white over its darker corner. Assignments show their kind's picture
(a notebook, a clipboard with a tick, a stopwatch and papers) beside the
title instead.

**Mako the panda** is the mascot: drawn in code, so he has emotions rather
than poses. He lives at the top of the dashboard beside "Welcome back", with
his line of the day in a speech bubble and one next step. His lines are
rule-based and short, from what the page already shows; he is a companion,
not an assistant there, and never claims to be an AI on the dashboard. He wears the season (a
blossom, a cap, a chinar leaf, a scarf) and celebrates into its particles.

**Mako the tutor** is the same panda as an AI tutor ("Mako is an AI and can
make mistakes" under the box; no tag beside his name, everyone knows). On the
test screen his three buttons sit at the right of the footer beside Back and
Next, the question list staying in the middle (after OnePrep's): Solve
together and Remix in the purple tint, Ask Mako solid with his face; words
from 1536 px, icons below, and a bar of their own above the footer under
1024 px. Remix opens a small card above itself first: "Difficulty of the
remix", a slider of three stops on a green to amber to orange track (slightly
easier, same, slightly harder), Generate, and "What is remixing?". He is a pane at the right of the test screen on
a laptop, its width dragged like the calculator's (it pushes the question
aside rather than covering it), and a sheet from the bottom on a phone: his
face and name, the typed questions left today, History and New. Hints come as
amber cards, one at a time; his words are grey bubbles, the student's purple
ones; buttons under the conversation (Give me a hint, Solve it together,
Explain this question, Why B?, Remix it) cost nothing, and only what is typed
uses the day's allowance. While the work is open a grey line says he won't
give the answer away, and in homework that the teacher sees the count of
hints, never the words. A remix takes the question's place: while Mako makes
it the whole question area breathes in SATMAKON purple inside a purple frame,
a sheen passing over it and a pill in the middle ("Mako is remixing the
question…"; still under reduced motion); then the new question rises where
the old one was, its strip tagged Remixed, with Check, Another remix and Back
to the question in the footer. Under a reviewed question the remix opens in
place below it, in a card with the same wash.

## The Arena

The one place that doesn't look like the rest, on purpose (as SatTashkent's
Duels didn't): a competitive corner in a neutral, editorial "chess site"
style. Dark by default whatever the app's theme, with its own switch; near
black and off white, hairline borders, square corners (6–8 px), almost no
shadows. Ratings, scores and titles in Newsreader, clocks and counts in
JetBrains Mono, the rest in Nunito. Green is ahead, right and won; red is
behind, wrong and lost; SATMAKON purple only for the brand (the wordmark's
dot, the rating chart, the activity squares). Motion is quick and quiet
(150 ms), with a little play only in waiting and celebrating: the breathing
search circle, the reveal badge popping in, the result's drifting dots.
SATMAKON purple is its accent, more than elsewhere in the app's grey and
white: the main button, the chosen segment, a switch on, the active tab and
the clock ring are filled or drawn in it (`--color-a-brand-fill`, `#7c3aed`
at night, `#3e008e` by day). Its pictures (`public/arena`) are night scenes
made for it: near black, purple light from above, a little gold; never Mako,
never text in them. They stay dark in the light theme, framed as cards with
white type over their dark left side.
Cups keep the same voice: gold marks what is official and the podium (gold,
then a neutral second, then the red-brown third), a cup being played has the
green breathing dot, and the bracket is plain hairline boxes in columns, the
reader's own tie edged in the brand's purple.

## Building blocks (`components/ui.tsx`)
`PageHeader` (icon tile, title, actions) · `Card` · `Widget` + `WidgetLabel`
(top-tinted card, uppercase label with icon chip) · `Pill` · `Segmented`
(tabs with counts) · `Stat` · `Progress` · `Modal` (blurred backdrop,
Escape/× close, focus moves in) · `Action` (pill CTA). The shell is
`layouts/AppShell.tsx`; the logo is `components/brand` (SVG paths).
