# Arena build spec (single source for every build agent)

The approved design is `docs/design-directions/final-arena.html` (B · Arena + D's challenges
master-detail, Ctrl+K palette and workspace). Its section "Implementation map" lists token values
(light + dark), screens → routes → components. Build the React app (`frontend-cdb`) to match it.

## Ground rules (all agents)

- Plain JavaScript (ESM), type-checked by `tsc --noEmit` (checkJs). React 19, Vite 8, react-router 7,
  Tailwind 4 + per-component CSS, Radix/shadcn-style components in `src/components/ui/`, `lucide-react`
  icons via `Shared/Icon.jsx`, `motion` for motion, Sonner toasts (`import { toast } from 'sonner'`).
- **All visual values come from tokens in `src/index.css`** (light block + `[data-theme='dark']` block).
  No hex/rgb/font names in components. New tokens go in `index.css` only.
- Desktop only (1024–2560 px). No emoji. No AI-slop (gradient blobs, glass, glow, generic copy).
  Every text pairing passes WCAG AA. Real hover / active / focus-visible / disabled / loading states.
- Use only real API data. Anything without a backend source is either built (see API below) or not shown.
- Keep `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` green. Add Vitest tests for
  new pure logic (hooks/utils). Do not commit, do not run git write commands, never read `.env*`.
- The dev servers are running (frontend http://localhost:5173, backend http://localhost:2001). Do not
  stop them. Verify your pages in your OWN Chrome tab (chrome-devtools MCP, emulate 1440x900 and
  1920x1080, light and dark) against the matching screen in final-arena.html. Never touch other tabs.
- Demo logins (password `CodeWars@2026`): `demo@demo.codewars.dev` (player, mid-table),
  `priya.sharma@demo.codewars.dev` (admin, #1), `admin@demo.codewars.dev` (admin).

## Phases and file ownership (avoid editing another phase's files)

| Phase | Owner | Scope |
|---|---|---|
| 0 | parent | Backend: all endpoints below |
| 1 | Foundation agent | `index.css` tokens (light+dark), theme toggle (`data-theme` on `<html>`, system default, persisted), fonts, data router migration (`createBrowserRouter` + `RouterProvider`), AppShell + HUD top bar (Play/Practice(=Challenges)/Ladder/Profile tabs, search pill, power-ups, score, rank+tier badge, avatar menu, theme toggle), `CommandPalette` (global Ctrl/⌘+K), `useECharts` hook + ECharts themes from tokens, Monaco light/dark themes from tokens, shared UI primitives (Button, Badge/Chip, Tabs, Segmented, ListRow, Card, Stat, Empty/Error states), `ConfirmDialog` + `useConfirm()` + `useLeaveGuard()`, Sonner restyle to Arena |
| 2a | Challenges agent | `/challenges` master-detail (`ChallengeBrowser`), `/challenges/:id` workspace (problem tabs, editor, resizable bottom panel Tests/Console/History, focus toggle, Accepted moment), hints flow, skip power-up flow |
| 2b | Pages agent | `/` Battle hub, `/leaderboard` Ladder, `/profile` (+ edit), auth pages, 404, admin restyle |
| 3 | Multiplayer agent | `/multiplayer` lobby + create room + quick match, `/multiplayer/:roomId` live room (reuses 2a workspace components), all battle flows |

## API (Phase 0, all under `/api`)

Existing endpoints keep their shapes. New / extended:

**Tiers** (score bands; same table in UI): Apex ≥300, Elite 150–299, Challenger 75–149, Rookie 1–74,
Unranked 0. Tier object: `{ name, level, min, next: { name, min } | null, toNext }`.
- `GET /tiers` → `[{ name, level, min, max }]`
- `GET /users/me` → adds `rank`, `tier` (object)
- `GET /leaderboard` → each row adds `rank`, `tier` (name), `solved` (unique count), `accuracy`
- `GET /leaderboard/user/:userId` → adds `tier` (object)

**Stats for charts**
- `GET /stats/platform` → `{ totals: { users, challenges, submissions, accepted }, daily: [{ date, submissions, accepted }] (90 days), hourly: number[7][24] (Mon-first, local IST hours), difficulty: [{ difficulty, challenges, attempts, accepted, acceptance }] }`
- `GET /leaderboard/user/:userId/history` → `{ scoreHistory: [[date, cumulativePoints]], calendar: { 'YYYY-MM-DD': submissions }, byCategory: [{ name, total, solved }], byDifficulty: [{ difficulty, total, solved }], recent: [{ challengeId, title, difficulty, verdict: 'Accepted'|'Wrong answer', at, runtime }] }`
- `GET /leaderboard/history?top=6` → `[{ username, points: [[date, cumulative]] }]` (ladder race chart)

**Challenges**
- `GET /challenges` (optional auth) → each item adds `solvedBy`, `attempts`, `acceptance` (0–100), `tests`, `hidden`, `hintCount`, and when logged in `myStatus: 'solved'|'tried'|'new'`
- `GET /challenges/:id/stats` (optional auth) → `{ attempts, accepted, acceptance, solvedBy, difficultyAvg: { attempts, accepted, acceptance }, mine: [{ at, isCorrect, runtime, passed, total }] }`
- `GET /challenges/recommended` (auth) → up to 4 `{ challenge (list item shape), reason }`: unsolved, from your weakest categories, Easy before Medium before Hard
- Hint: `GET /hints/:challengeId/:index` → `{ hint, remainingHints, cost }` (cost 0 if already revealed)

**Search (palette)**: `GET /search?q=` (optional auth; q 1–50 chars) → `{ challenges: [{ _id, title, category, difficulty, acceptance }], players: [{ _id, username, score, rank, tier }], rooms: [{ roomId, roomName, status, players, host }] }` (max 5 each)

**Multiplayer**
- `GET /multiplayer/rooms` → waiting rooms (now with `host` username and `playerNames`)
- `GET /multiplayer/rooms/recent?limit=12` → completed rooms `[{ roomId, roomName, date, players: [username], rounds: [{ challenge, winner }] }]`
- `GET /multiplayer/mine` → rooms you are in that are `waiting` or `active` (`[{ roomId, roomName, status }]`)
- `POST /multiplayer/quick-match` → joins the fullest waiting room with a free seat that you are not in; if none, creates "Quick match" with 2 random Easy/Medium challenges. Returns `{ session, created: boolean }`
- `POST /multiplayer/room/:roomId/leave` → waiting: removes you (host leaves → next player becomes host; last player → room deleted); active: you forfeit (`left: true`, no more submits). Socket emits `playerLeft { roomId, username }`. Returns `{ left: true, roomDeleted?: boolean }`
- Joining/creating/quick-matching while already in another waiting/active room → `409 { message, roomId, roomName }`

## Flows, validation and confirmations (frontend; Phase 1 builds the primitives)

`useConfirm()` returns `confirm({ title, description, confirmLabel, cancelLabel, tone: 'danger'|'default' }) → Promise<boolean>` rendered with the shared `ConfirmDialog` (AlertDialog: focus trap, Esc = cancel, Enter = confirm, destructive button styled danger). `useLeaveGuard(when, { title, description, confirmLabel, onLeave })` blocks router navigation (links, palette, back) via `useBlocker` and adds `beforeunload` for refresh/close while `when` is true.

| Situation | Behaviour |
|---|---|
| Solo workspace, leaving | No block: drafts autosave per challenge. If code changed since load, toast "Draft saved" (neutral). |
| Solo workspace, Run/Submit in flight | Block: "Your submission is still being graded. Leave anyway?" |
| Live battle (active, you haven't forfeited) | Block any navigation/palette/logout/refresh: "Leave the battle? You forfeit this game and can't rejoin." → confirm calls `POST /room/:id/leave` then navigates |
| Waiting room, you are host | Block: "Leave and hand over the room?" (or "close the room" if you are alone) → `leave` |
| Waiting room, not host | Block: "Leave Evening arrays scrim?" → `leave` |
| Join / create / quick match while in another room | Dialog: "You're in <room>. Leave it and join <target>?" → leave then join; or "Go to <room>" |
| Battle submit | Confirm: "Submit your final answer? You get one submission per round." |
| Reveal hint (cost > 0) | Confirm: "Reveal hint 2? Costs 5 pts (score 145 → 140)." Already-revealed hints open without confirm. |
| Skip power-up | Confirm: "Use a skip? You have N left." Disabled with reason at 0. |
| Reset code | Confirm (danger) |
| Logout | Confirm only during an active battle (forfeit) |
| Unsaved profile edits / create-room form with selections | Block navigation: "Discard your changes?" |
| Start game | Host only; disabled with tooltip until ≥2 players |
| Validation | Inline field errors from API `errors[]` (map `path` → field), never only a toast. Room name 1–60, 1–3 challenges; username 3–30; email; password 8–128 + confirm match; code 1–50k chars |

All dialogs and toasts use plain, specific copy (title + one sentence), no exclamation marks.

## Navigation, scroll and deep links (user requirement, all phases)

- **Back/forward restores, never reloads.** Returning to a list (challenges, ladder, lobby, hub) shows it
  instantly at the same scroll position, with the same filters and the same selected row: no spinner, no
  refetch flash. Data comes from a shared query cache (TanStack Query, set up in Phase 1:
  stale-while-revalidate, `placeholderData: keepPreviousData`, sensible `staleTime`); a background
  refresh updates it silently.
- **New navigation starts at the top.** Window scroll restoration uses react-router's
  `<ScrollRestoration>` (data router): restore on POP, top on PUSH/REPLACE. Inner scroll containers
  (master-detail list, problem pane, ladder table, palette list) restore their own position per route
  key via `useScrollMemory(key)` (sessionStorage) and never leak to another page.
- **No stuck pages.** Body/scroll locks (dialogs, palette, auth modal) are always released on close and on
  route change; the page must never freeze or keep `overflow: hidden` after a dialog.
- **Deep links.** URL = state, so refresh and shared links reopen the same view:
  `/challenges?q=&difficulty=&category=&status=&selected=<id>`, `/challenges/:id?tab=description|hints|submissions&panel=tests|console|history`,
  `/leaderboard?view=podium|race&compare=<ids>`, `/profile?section=`, `/multiplayer/:roomId`.
  Filters update with `replace` (no history spam); opening an item uses `push`.
- **Auth as modals.** `/login` and `/signup` open a modal over the current page (background-location
  pattern); visiting them directly shows the modal over the Battle hub. Protected routes open the
  login modal and continue to the intended page after sign-in. Switching sign-in ↔ sign-up stays inside
  the modal (animated), Esc/overlay closes and returns to where you were.

## Alignment and sizing (user requirement, all phases)

- **One control height scale** (the `Button` primitive): 36 (sm) / 40 (md) / 44 (default) / 52 (lg). Everything that sits in one row
  (HUD logo tile, nav segment group, search pill, icon buttons, score/rank chips, avatar) shares one
  height and one vertical centre line. The HUD is 72 px with every item 44 px, centred.
- **Equal columns**: side-by-side panels in a grid row end on the same bottom edge
  (`align-items: stretch`; the inner list grows or scrolls, the panel footer sticks to the bottom). A
  right-hand stack (e.g. Top players + Multiplayer rooms) must not end lower or higher than the main panel.
- **One panel header pattern** (`PanelHeader`): title left, ONE action right, same height in every panel,
  title and action vertically centred on the same line. The action is always the same component
  (`Button variant="ghost" size="sm"` with a trailing chevron), never a mix of buttons and bare links.
- **Inside cards**: content on a shared left edge; trailing meta (chips, numbers, function names) on a
  shared right edge and right-aligned; a card's primary button aligns with the card's trailing column, not
  floating; numbers use tabular figures.
- **Buttons in a group** have equal heights; primary/secondary pairs in a hero sit on one baseline; a
  secondary button must keep ≥3:1 boundary contrast against whatever surface it sits on (light hero in
  dark theme included).
- **Spacing grid**: 4 px base; panel padding 20/24; gaps between panels 20 (≤1440) / 24 (wider). No
  one-off margins to nudge things into place.
- **Check it, don't eyeball it**: before reporting, run an alignment audit in the browser
  (`getBoundingClientRect` on every row of siblings: same `top`/`bottom` within 1 px for items meant to
  align, equal heights for controls in a row, panels in a grid row with equal bottoms) at 1366, 1440 and
  1920 widths, light and dark, and fix every miss.

## Motion, hover and copy (user requirement, all phases)

- **One card behaviour everywhere** (`Card` / `InteractiveCard` primitive from Phase 1): on hover a
  2 px lift, border to `--accent-edge`/`--live-edge`, a soft shadow step, an optional pointer-tracked
  1 px border highlight; on press scale 0.985; spring (stiffness ~400, damping ~30) via `motion`,
  transform/opacity only, no layout shift, reduced-motion = colour change only. No glow, no tilt.
- **Copy budget.** No paragraphs on app screens. Headings ≤ 4 words, helper text ≤ 1 short line,
  numbers and labels carry the information; details go behind tooltips, "More" toggles or the palette
  preview. Empty states: one line + one action.
- **Illustration** for the auth modal (and empty states): token-coloured, drawn in code, a sketch style
  with Rough.js (`roughjs`) or hand-built SVG/HTML-CSS, lightly animated. No stock images, no emoji.
