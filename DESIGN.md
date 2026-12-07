# Design System: Satsang

Calm, warm, respectful. The structure carries over from the restaurant app
(which Raj liked): a soft grey ground, white cards with hairline borders and
soft shadows, light headers, a tab bar where the active tab sits on a soft
pill. Satsang gets its own palette (Peacock) and font (Mukta).

Tokens live in `constants/theme.ts`; components read them through
`createStyles()` / `useTheme()` in `lib/theme.tsx`. Never import a palette
at module scope.

## Colour

**Primary: Peacock blue** `#1D5C6E` (dark mode `#86C5D6`). Buttons,
selection, links, the avatar. One brand colour, used with restraint.

**Accent: Brass gold** `#8A6418` (dark `#E2C07A`). The verse overline and
the reminder tile. Never for buttons.

**The four areas** (one muted family; each passes 4.5:1 on white and on its
own soft tint):

| Area | Colour | Soft | Icon |
| --- | --- | --- | --- |
| Today | brass `#8A6418` | `#F6EEDC` | sunny |
| Journal | lotus rose `#9B4560` | `#F7E7EC` | book |
| Community | peacock `#1D5C6E` | `#E2EEF1` | people |
| Events | indigo `#4A58A3` | `#E8EAF6` | calendar |

An area's colour appears only in its header tile, its tab pill and small
highlights inside it.

**Neutrals:** ground `#F3F5F7`, card `#FFFFFF`, border `#E1E6EA`, text
`#18222A`, muted text `#5A6670`, subtle (icons only) `#88939C`. Dark mode
mirrors every key (`#111518` ground, `#1A1F24` card).

**States:** soft tints with dark text (success green, amber alert, red danger,
blue info). No saturated warning signs.

## Type

- **Mukta** (500/600/700) for headings, the verse, figures and tab labels.
  It has Devanagari, so Hindi and Sanskrit will match later.
- System font for body text.
- Screen title 30pt; the verse 21pt with generous line height (it's the one
  thing on Today that should feel unhurried).
- Mukta has a tall line box: always set `lineHeight` on small Mukta text.

## Layout and shape

- Radii 8 / 12 / 16 / 22. Cards 16.
- Screen padding 16; content max width 680 (iPad), web frame 520.
- Touch targets 44pt minimum (use `hitSlop` on small controls).

## Components

- **Screen header:** area icon tile (top left), round initials avatar (top
  right, opens Settings), big title on its own line, small subtitle.
- **Tab bar:** four tabs, active one on a soft pill of its area colour.
- **Verse card:** brass overline with the reference, Mukta verse, attribution
  caption, one primary button.
- **Prayer request card:** name (or "Anonymous"), time, text, pills
  (Leaders only / Answered / Yours), and an "I'm praying · n" pill button
  that fills peacock when pressed. Actions sit behind a visible "…" button,
  never a hidden long-press.
- **Settings:** Hevy-style profile card, then grouped rows with soft icon tiles.

## Do

- Keep it quiet: one primary button per screen.
- Write plain, kind copy. Let Raj approve religious wording.
- Check contrast for any new colour (4.5:1 for text).

## Don't

- No heavy black header bars, letter badges or bright yellow signs.
- No sacred symbols as decoration.
- No streak counters, badges or guilt-inducing nudges.
- No "AI-looking" defaults (cream + serif + terracotta, neon on black).
