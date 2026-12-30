# Genji Ball brand rules (draft)

## The library

- A fully fledged UI library from the start: tokens, CSS, icons and framework-free web components (`<gb-…>`) with their behaviour built in.
- Must work in the website (genjiball-ranked) and the host tool (Tauri), both plain TypeScript with no framework.
- Own repo `genjiball-ui` (fifth repo, same workspace rules), published as a versioned public package on npmjs.com under `@genji-ball-team` (no install token needed); apps upgrade deliberately.
- Comes with a docs/gallery site showing every component and state (e.g. ui.genjiball.us).

## Direction

- Esports broadcast + a Genji touch, with the minimalism of the current site.
- Rule zero: restraint. Drama only in a few moments (rank-ups, results, hero); everything else flat and quiet.

## Colour

- Dark first. Only dark ships now, but tokens are named by role (`surface`, `text-muted`, `accent`), never by colour, and components never hard-code colours, so a light theme can be added later.
- Every colour is defined in OKLCH.
- Brand green: `oklch(79% 0.132 158)` (was #67d49a).
- No region colours. Region is text only, never colour.
- Neutrals: hue 210 (teal-blue), low chroma.

| Token          | Value                    |
| -------------- | ------------------------ |
| bg             | `oklch(15% 0.007 210)`   |
| panel          | `oklch(17.7% 0.008 210)` |
| raised         | `oklch(21.4% 0.010 210)` |
| line           | `oklch(24% 0.011 210)`   |
| border         | `oklch(28% 0.012 210)`   |
| key            | `oklch(33% 0.014 210)`   |
| control-border | `oklch(52% 0.012 210)`   |
| muted          | `oklch(63% 0.012 210)`   |
| soft           | `oklch(80% 0.008 210)`   |
| fg             | `oklch(96% 0.005 210)`   |

- Brand green means only "Genji Ball / interactive": logo, primary buttons, links, active tab, focus.
- Gains and losses never use brand colours, and never colour alone (always ▲▼ or a WIN/LOSS label too).

| Token | Value                 | Use                  |
| ----- | --------------------- | -------------------- |
| up    | `oklch(80% 0.11 230)` | gain, win, rating up |
| down  | `oklch(73% 0.16 48)`  | loss, rating down    |

- Warnings use `down` (orange) or a neutral style with an icon, never gold.
- Gold `oklch(86.6% 0.126 90)` = earned prestige only: records, tourney winners, top marks. Never on buttons, warnings or ordinary UI.
- Titles have their own themes, outside the gold rule, and are the one place for motion and glow on a leaderboard:
  - **God = white light.** White rim running round the row, glowing white place and rating, shimmering name, cream-white chip.
  - **Demigod = dark red.** Slower red rim turning the other way, red tier bar and haze, deep red chip.

| Token     | Value                   |
| --------- | ----------------------- |
| god       | `oklch(100% 0 0)`       |
| god-cream | `oklch(97% 0.04 93)`    |
| god-rim   | `oklch(93.7% 0.086 92)` |
| demi      | `oklch(48.6% 0.185 28)` |
| demi-hi   | `oklch(62.6% 0.182 32)` |
| demi-deep | `oklch(36.4% 0.149 29)` |
| demi-dark | `oklch(24% 0.026 11)`   |

### Rank tiers

- Tuned in OKLCH: same colour families as before, but brightness evened out so every tier reads on the dark background (the top tiers used to be the darkest).
- Applies everywhere: site, host tool, bot, and the in-game rank tags. Changing the game means updating `genjiball-ranked/src/config.ts` and GenjiBall-CE v1.3.3R `src/features/rank-tags.opy` together, then re-releasing 1.3.3R.
- Tier colour shows on the tier chip, the row's side bar, a progress bar and as a **wash**: a faint light of it (9%) over the start of a leaderboard row or a player's header. Never on text or numbers, so it stays apart from gold, up and down. The one exception is the tier's own name in the rank-up moment.

| Tier        | Token value           | RGB (game / config) | Was           |
| ----------- | --------------------- | ------------------- | ------------- |
| Rookie      | `oklch(82% 0.07 185)` | [143,211,202]       | [126,224,200] |
| Apprentice  | `oklch(68% 0.11 50)`  | [207,131,88]        | [205,127,50]  |
| Master      | `oklch(86% 0.15 100)` | [232,211,79]        | [255,215,0]   |
| Grandmaster | `oklch(76% 0.16 70)`  | [240,156,23]        | [255,140,0]   |
| Ascendant   | `oklch(70% 0.15 265)` | [112,154,251]       | [60,160,255]  |
| Champion    | `oklch(68% 0.2 22)`   | [251,87,93]         | [150,0,0]     |
| Sovereign   | `oklch(69% 0.19 305)` | [183,119,248]       | [90,20,140]   |

## Type

- One font: **Saira** (variable, self-hosted), for everything including the logo.
- Width axis does the work: condensed (~72–80%) for labels, headings and big numbers; normal width for body text.
- Labels: small, uppercase, condensed, wide tracking (~.16em), muted.
- Numbers: always tabular.
- One scale of seven steps. Components use a step, never a size of their own, except where the size belongs to the component itself (an avatar's initial, set from the avatar's size; a stat's big number).
- Floor: no text under 0.66rem (about 10.5px), anywhere: chips, chart labels and marks, captions included. A test fails the build below it.

| Step    | Size    | Weight | Width | Use                                                                                             |
| ------- | ------- | ------ | ----- | ----------------------------------------------------------------------------------------------- |
| display | 3rem    | 800    | 76%   | big numbers, hero                                                                               |
| heading | 1.4rem  | 700    | 80%   | page heading                                                                                    |
| title   | 1.05rem | 650    | 85%   | section and dialog titles                                                                       |
| body    | 0.9rem  | 400    | 100%  | running text                                                                                    |
| compact | 0.85rem | 400    | 100%  | controls and dense rows: buttons, inputs, nav, menus, pager, table and leaderboard rows, toasts |
| small   | 0.75rem | 400    | 100%  | secondary text: field labels and errors, tooltips, deltas, chart names and key, hints           |
| label   | 0.7rem  | 700    | 75%   | uppercase labels, column headers, stat labels, chart axes; tracking 0.16em                      |

- A component may set its own weight on a step (a field label is semibold small), but not its own size. The one exception is what's typed on a touch screen (Inputs).
- Chips sit between label and the floor, still compact: tier chip 0.68rem, title chip (God, Demigod) 0.66rem. A tier mark on a chart uses the tier chip's size.

## Genji touch

- Logo: keep the current mark, a green ball sliced by one diagonal blade cut (`favicon.svg`).
- Motion: one signature move, the **blade slash**: a thin green line cutting diagonally across the element (same angle idea as the logo cut), ~0.55s, then fading. On a wide, low box (a table row) it runs from corner to corner instead, so it crosses all of it.
  - In gold when what changed is earned: a new best rating, a new record. Green otherwise.
  - Plays once, only when something just changed in front of you (rating update, rank-up, match result) or when you press a primary button. Never loops, never on page load. Off under reduced motion.
  - Goes with: the number counting up (~0.6s, ease-out) and the delta fading in.
  - The light sweep belongs to the God title only, so titles stay special.
  - Everything else moves as Motion says: short, once, and because of something you did or something that arrived.
- Icons: a custom set, high quality, never generic or "AI slop".
  - Style: duotone. 1.75px rounded outline on a 24px grid, plus a soft fill (currentColor at ~20%). Checked at 16, 20 and 24px.
  - Theming comes from the subjects, not from a filter. No mechanical cut or effect applied to every icon (tried: reads as damage).
  - Chosen subjects: player = Genji faceplate (V visor, pointed chin); matches = the logo's sliced ball; records = medal with a "1"; deflects = katana + slash arc; live = ball with speed lines; leaderboard = podium.
  - Everyday icons in the same style: search (a lens), close (an ×), back (an arrow left), next (an arrow right), share (an arrow rising out of an open box), enlarge (four corners pointing out), external (an arrow out of a square), copy (two sheets) and tourney (a cup on a short stem). The fill goes on the closed shape (the lens glass, the box, the front sheet, the cup). Line-only icons (close, back, next, enlarge) have no fill.
  - Avoid: the 4-point "AI sparkle" star, generic person silhouettes, Western sword shapes.
  - The dash-afterimage (offset fill) is motion only (hover/active), never static.
- No kanji or Japanese text as decoration.

## Motion

Motion says what just happened: what you pressed, where the choice went, what arrived. It never decorates a page at rest. Every one plays once, and none of them delays a click or a key.

| Token          | Value                            | Use                                     |
| -------------- | -------------------------------- | --------------------------------------- |
| press-duration | `0.12s`                          | hover and press on controls             |
| move-duration  | `0.24s`                          | a marker sliding, a dialog or toast in  |
| enter-duration | `0.32s`                          | content arriving                        |
| enter-step     | `0.025s`                         | the wait between one row and the next   |
| draw-duration  | `0.9s`                           | a chart drawing itself, your row moving |
| move-ease      | `cubic-bezier(0.2, 0.8, 0.2, 1)` | all of these: fast off, soft landing    |

- **Press:** everything you can press answers while it's held, on a touch screen too. What has its own box (buttons, chips, form squares) shrinks to 97%. A row gets the `raised` fill, an item in a list on `raised` the `key` fill, and text on its own (nav, tabs, pager, column headers) goes to `fg`. A primary button also gets the blade slash, in `fg`, across itself.
- **Slide:** in a segmented control, tabs or nav, the marker slides from the old choice to the new one, so the eye follows it.
- **Enter:** rows that just loaded rise 6px and fade in one after another, the first time only: the first 12 in turn, any others with the twelfth. Where placeholders were showing, all rows fade in on their spot at once, over `press-duration`. Later answers just show, and so does a page you come back to.
- **Leave:** an overlay fades out over `press-duration`. It's out of the way at once: what's under it can be clicked, and focus is already back.
- **Draw:** a rating or compare line draws left to right, bars and progress bars grow from their base. When they first come into view, and again when their data changes, never on a resize.
- **Rank-up:** the one big moment. The old tier's name fills the screen, the blade cuts it in two and the halves slide apart along the cut. The new tier's light opens out of the gap and its name lands, white above the cut and the tier's colour below, like the logo. Then the rating counts up. Only for the player themselves, only when their tier went up, once. Any key or click ends it.
- **Tournament win:** the other full-screen moment. The bracket draws itself in from both sides of the screen to the final, the winner's path in gold, and where the two sides meet the cup and the winner's name land, white above the cut and gold below. For everyone who opens the tournament's page, once each, and only while it's news (7 days).
- **Your news:** what changed for you since you last looked shows once, on the page it belongs to, when you see it. Your row in a match you just played: the rating counts from before the match to after it, with one slash. Your row on the leaderboard: it slides from the place it had to the one it has (`draw-duration`), the rows it passed make room, and its place counts along. A record broken since your last visit counts up from the old one with a gold slash. A first visit has no before, so nothing plays.
- **Live rows:** in a list that keeps itself up to date, a new row rises in, the others slide to make room, and a figure that changed rolls over, up when it grew.
- Under reduced motion all of it is off, and the end state shows at once.

## Voice

- Plain and short by default ("You reached Diamond." / "No matches yet.").
- A little game slang where it describes gameplay: deflected, beamed (ball straight in someone's face), edashed (deflect + dash). Keep the list simple; no extra terms.
- Slang goes in: stat names, match timelines, records, highlights, rank-ups, bot posts.
- Slang stays out of: errors, forms, settings, uploads, anything a frustrated host reads. Errors say what happened and what to do.
- Subtext is the exception: a small muted caption only where it adds something the UI can't show (a timestamp, a source, a real warning). Never one on every card or panel by default; if a caption is just explaining the UI, fix the label or layout instead.

## Density

- Goal: low cognitive load. Never more on screen than a player needs to process.
- One spacing scale on a 4px base, two densities: compact for tables, lists and leaderboards; comfortable for page layout, cards, hero areas and forms.
- On phones, tables step up to comfortable; tap targets at least 40px tall.
- Tables on a narrow screen never shrink their text or wrap a row into a jumble:
  - A table can mark columns as lower priority. When the table doesn't fit, those columns drop out first, before anything scrolls. The row's name and its main value (e.g. rating) are never lower priority. Neither is any column whose value people need: a dropped column can't be brought back on that screen.
  - If it still doesn't fit, the table scrolls sideways. The first column, the row's name, stays in view at the start while the rest scrolls under it, on the row's own background, so every row stays readable.

## Accessibility

- Target: WCAG 2.1 AA everywhere.
- Text contrast at least 4.5:1 (3:1 for large text and UI outlines). Checked: muted is the weakest text at 5.0:1 on raised; tier chips go down to 4.6:1 (Champion and Sovereign were lightened to get there). `line` and `border` are decorative separators and need no ratio; an edge that shows where a control is uses `control-border`.
- Visible focus ring (brand green) on everything focusable; every component works by keyboard.
- Icons and charts carry screen-reader labels; icon-only buttons need a label.
- Reduced motion: slash, count-up, title effects and sweeps switch off.
- The library tests this: a token-pair contrast test fails the build below AA, and a type test fails it when any text is under the floor (see Type).

## Charts

- Rating line: one colour for the whole line, from the net change over the shown range: `up` (blue) if up, `down` (orange) if down. Matches the ▲/▼ delta in the header. Never per-match stripes. Under it, the same colour fades from 14% to nothing at the bottom, so the shape reads at a glance.
- Rating line time axis: a few date ticks spread along it (as many as fit without crowding, at least three when the range allows), not only the two ends. Ticks never overlap each other or the ends.
- Tier thresholds: dashed line in the tier colour with its small tier chip; reaching a rank = crossing a line. No tier-coloured bands.
- Clickable: each point opens that match. Hover (or first tap on phones): pointer cursor, green crosshair and dot, tooltip with match, place, rating, delta and a green "Open match →".
- Other charts: neutral marks; colour only where it means something (up/down, tier chips, gold for records). Recessive grid and axes, 2px lines, tabular numbers, one axis only, screen-reader label on every chart.
- Compare chart: one line a player, up to three, told apart by stroke as well as shade, never by hue: `fg` solid, `soft` dashed, `muted` dotted. Up and down don't apply, since the chart compares players, not one player over time. Each line has its player's name at its end, plus a key above the chart; the key always stays. The names at the line ends never overlap: when lines end close together, their names are nudged apart just enough, staying in the same order top to bottom as the line ends. When the chart is too short to fit every name apart, it draws no names at the line ends at all rather than overlapping ones; the key still names every line. Tier lines, hover and click work as on the rating line; the tooltip lists every player's rating at that point.
- Bar chart (e.g. activity a day): bars in `soft`, fading down to the axis; pointing at or focusing one turns it `fg` and dims the rest. A zero is a 2px stub in `border`, so the day still shows. Bars are rounded at the top only. The axis is the first and last label under the bars, with the highest value in the chart's label. Each bar is focusable, arrow keys step between bars, and each bar has a tooltip and a screen-reader label with its value.

## Buttons

- Primary: solid brand green, dark text. At most one per screen: the obvious next step.
- Secondary: grey (raised fill, 1px border), normal text.
- Ghost: text only, for small actions ("Show more", "Copy").
- Danger: orange (`down`) outline, for deletes and destructive admin/host-tool actions; always confirmed.
- All rounded 6px, at least 40px tall on phones, green focus ring. Press and slash as in Motion.

## Feedback

- Inline for anything tied to one control: "Copied ✓" in place of the button text, form errors under their field.
- Toasts for background events (upload finished, match came in, sync failed): bottom-right on desktop, bottom-centre on phones, floating shadow. More than fit on the screen scroll, the newest in view.
- When a toast comes or goes, the others slide to their new place.
- Successes auto-dismiss after ~4s; errors stay until closed, say what happened and what to do, and offer a fix button when there is one ("Retry").
- Always an icon (✓ / ⚠) plus text, never colour alone. Error and warning use `down`; success uses `up`.

## Players

- Name only for now: name, tier chip, title if any. No generated or fake avatars.
- Later (not now): players may link Discord. Their Discord picture then shows on their profile, probably not on the leaderboard.
- The library still ships an avatar component from the start: picture if there is one, grey initial if not, hidden by default.
- Recent form: a row of small squares (32px, 40px on phones), oldest left and newest right, so it reads like the chart. Each square shows the place as a tabular number and opens its match. A win is filled with `up` and has dark text. Other places are on `raised`, in `soft`. The number tells the place, so colour is never the only cue, and each square has a full label ("Won round 3 of match #812").

## Loading

- Skeletons: placeholder shapes (`raised` on `panel`) in the real layout, so nothing jumps when data arrives. Slow, faint pulse; static under reduced motion.
- Only after ~300ms, so fast loads never flash grey.
- Short actions (a button submitting): small inline spinner in the button, button keeps its width.

## Shape

- Rounded everywhere, one consistent radius (6px; small chips 4px). No chamfers, slashes or clip-path shapes.

## Depth

- Flat at rest: page panels and cards are separated by background step (bg → panel → raised) and a 1px `line`/`border`, never a shadow.
- Shadow means "on top and temporary": only menus, tooltips, popovers, dialogs and toasts get one soft dark shadow (one token, `shadow-float`).
- Dialogs also dim the page behind them.

## Overlays

Tooltips, popovers, menus and dialogs: the things that sit on top of the page for a moment.

- All of them: `raised` fill, 1px `border`, 6px radius, `shadow-float`. Tooltips, popovers and menus fade in over `press-duration` while moving 4px away from what opened them, a dialog over `move-duration`. They fade out as Motion says, and come and go at once under reduced motion.
- Placed below what opened them, lined up with its start edge, or its end edge when only that fits; above it when there's no room below. Always kept 8px inside the window, and they follow it on scroll.
- **Tooltip:** a few words naming or explaining a control, never anything to click. Shows after ~400ms of hover, straight away on keyboard focus; Escape hides it. The pointer can move onto it without it closing. Not on touch screens, so nothing may be only in a tooltip. An icon-only button still needs its own label.
- **Popover:** a small box of content or controls (filters, a share link) opened by a button. Click outside or Escape closes it, and focus goes back to the button.
- **Menu:** a short list of actions opened by a button. Items are text (an icon only if every item has one), 32px tall (40px on touch screens), hovered or focused item on `line`. Destructive items in `down`, last, after a divider. Arrow keys, Home, End and the first letter move; Enter runs an item and closes the menu; Escape or Tab closes it.
- **Dialog:** only to confirm something destructive or ask one short question, never for content that could be a page. Dims the page (`scrim`), centred, at most 440px wide. A heading that is the question ("Delete this match?"), one plain line on what happens, then the buttons at the bottom right: Cancel first, the action last, named by what it does ("Delete match", never "OK"). Focus starts on Cancel and stays in the dialog; Escape and a click on the dimmed page cancel. The page behind it doesn't scroll, and toasts show above it, where they can be closed.

| Token | Value                      | Use                            |
| ----- | -------------------------- | ------------------------------ |
| scrim | `oklch(5% 0.01 210 / 0.6)` | the dimmed page behind dialogs |

## Inputs

- `raised` fill, 1px `control-border` (3:1 against the surface, so the field can be seen), label above (never placeholder-only), green focus ring.
- On touch screens the text in a field is 1rem (`touch-input-size`): an iPhone zooms the page in on anything smaller.
- Errors go below the field in `down` with ⚠ and say how to fix it.
- **Search box:** a field with the search icon at its start, and a label (shown, or for screen readers when the page heading says what it searches). When suggestions come, they appear in a list below the box with the overlay look, at most 8. In each one, the part that matches is in `fg`, semibold, and the rest is in `soft`. Arrow keys move through the list; Enter opens the item; Escape closes the list, then clears the box. "No one called “x”." when nothing matches. A page with one main search lets `/` focus it, shown as a small key hint inside the box while it's empty and not focused, and never on touch screens.
- **Segmented control:** one choice out of 2 to 4 short options, all in view (region, a view switch). The options sit in a track with the `panel` fill and a 1px `border`. The chosen one is a lit key: `key` fill, `fg` text and a light top edge, no green bar. Arrow keys move the choice. Use it to change the view of a page; going to another page is tabs or nav.
- **Chip select:** any number of a handful of short options, all in view (the tiers in a filter). Each option is a chip with a 1px `control-border` and its text in `soft`. A picked one has its border and a 14% fill in its colour, its text in `fg` and a ✓ before it, so it never rests on colour alone. The ✓ takes the place of the option's mark, so picking one moves nothing. A tier's colour is its tier's, and its mark a dot in it; any other option's is green, and its mark an open ring. Use it to narrow a list; one choice out of a few is a segmented control.
- **Pager:** "← Previous" and "Next →" as ghost links at the two ends, with "Page 2 of 9" in `muted` between them. Every page has its own URL. At the first or last page, the link that can't go anywhere is hidden but keeps its space, so nothing moves.

## Progress

- **Progress bar:** how far something is between two numbers (the next tier). 10px tall, in ten steps with the slash's angle between them, on `border`, filled with the tier's colour (or `soft`) that builds up to the tip. The number itself is always in text next to it.

## Tournaments

- **Bracket:** one column a round, winners bracket on top, losers under it, the grand final after both. Each match is a `panel` box with a row a side: seed, name, score. The winner's row is `fg` with its score on `key`, the loser's is `muted`. A side not known yet says where it comes from ("Winner of 3"), so every match has its number next to it.
  - What a round's matches share (best of three, the time) is said once, in the round's heading, never on each match.
  - Lines go from each match to the next in `border`, and in `control-border` once it's decided. The champion's way through the bracket is gold: the one place a line is. Pointing at a side lights up its way in `fg`.
  - Live is the word with a plain dot, and a `soft` edge round the match. It doesn't blink.
  - On a phone it shows one round at a time, each match as wide as the screen, to swipe through or pick by name. The whole bracket is the other view, zoomed out.
  - In a bracket taller than the screen, the round names stay at the top while their matches scroll by.
  - A bracket wider than the page scrolls sideways and fades out where there's more. It opens on the viewer's own next match, else on what's live, else on the first match still to play, or on the final once all are played. It can be zoomed out to fit. However far out, names stay readable: the matches get taller instead, and only the names are left. A tap then goes to that match.
  - The viewer's own rows have a `fg` bar on their edge. A name too long for its row takes a second line.
  - A result that comes in while you watch plays the slash over its match.
- **Predictions:** each side of an open match is a button; the picked one gets a green mark and goes on to the next match. Over the bracket it says how many are picked, and when a changed pick cleared later ones. After the match, "✓ Picked Ronin" in `up` or "✕ Picked Ronin" in `down` over it. A split between two sides is a bar in `soft` and `border`, with both shares as numbers.
- **Match:** the two sides face each other with the score between them in the display step, the games under it. A single player has their tier's bar on their edge, as in a leaderboard row. Two regions meet with their names on grey chips, never in a colour.
- **Podium:** first in the middle, higher, in gold with the cup. Second and third are neutral: no silver or bronze.
- **Score entry** (staff): asks for the next game until the match is decided, says who wins in words ("by forfeit" too, with the played scores then in `muted`), and can't save a match that isn't decided.
- **Pictures for Discord** are the same components at their full width, not a design of their own.

## Empty states

- One `muted` line saying what's missing, plus an optional action ("No matches yet." / "Host a ranked lobby").

## Package

- `@genji-ball-team/ui` on npm, public. Web components prefixed `gb-`, CSS tokens as custom properties.
