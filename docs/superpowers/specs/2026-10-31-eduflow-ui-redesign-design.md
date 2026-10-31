# EduFlow UI Redesign: App and Product Site

**Date:** 2026-10-31
**Status:** Approved in brainstorming; awaiting written-spec review
**Branch:** `feat/ui-redesign` (from `main` at 497036f)

## 1. Context and goals

EduFlow is a multi-school SaaS: the super-admin onboards schools, and Saint Jude's Academy is the first. The launch MVP and the product site are live on `main`. Their UI is functional but plain:
- Tailwind 4 with a generic token set in `src/app/globals.css`
- only three shared components (`Button`, `Card`, `Input`)
- most of the 87 `.tsx` files styled one by one

**Goal:** give the app and the product site one shared visual system that is polished, playful and consistent. Then restyle every screen with it. The four upcoming features (CSV import, parent email alerts, announcements, grade-specific views) will then be built from the same kit.

**Visual reference:** a school-app concept by SM Rubel on Dribbble, supplied by the user. We adopt its *visual language*, not its layouts or assets:
- soft pastel gradient hero cards
- very rounded shapes
- black pill primary buttons
- big friendly headings and generous white space
- a floating pill bottom navigation
- playful 3D objects
- small date and tag chips

**Success criteria**

- The app and the site look like one product. Every screen is built from the kit in §3, with no one-off styling of buttons, cards, fields or navigation.
- Parent and teacher screens feel native on a phone (375px wide). Admin screens stay efficient on a laptop and usable on a phone.
- WCAG 2.1 AA: contrast, keyboard use, focus, labels and reduced motion (§6).
- Marketing home page scores Lighthouse mobile 90+ for performance and 95+ for accessibility.
- All existing tests stay green: 263 pgTAP, 56 unit, 60 end-to-end. No database changes.

### Decisions (from the user)

| Topic | Decision |
|---|---|
| Priority | UI redesign first; then the four features, built with the new kit; website copy pass last |
| Style | Visual language of the supplied Dribbble reference |
| Illustrations | Free, commercially licensed 3D object set (e.g. 3dicons.co, CC0). Objects only, no people |
| Approach | A: our own EduFlow design system on Tailwind 4, with Radix primitives, Lucide icons and Motion |
| Scope | App (all portals and auth pages) and product site together |

### Out of scope

- Dark mode. Tokens are structured so it can be added later.
- New features.
- Database or RLS changes.
- Content and copy changes beyond what a layout needs.
- Custom or commissioned illustrations.
- Any new pages.

## 2. Visual foundations

### 2.1 Colour tokens

These replace the current Material-style tokens in `globals.css`. They are exposed through `@theme inline` so they work as Tailwind utilities, e.g. `bg-surface` and `text-ink`.

| Token | Value (starting point; tuned for contrast) | Use |
|---|---|---|
| `--canvas` | `#F6F7F9` | app background |
| `--surface` | `#FFFFFF` | cards |
| `--surface-muted` | `#EEF0F3` | inputs, chips, table header |
| `--ink` | `#0E1116` | text, primary button |
| `--ink-muted` | `#5B6270` | secondary text (≥ 4.5:1 on white and canvas) |
| `--line` | `#E3E6EB` | dividers (optional; shadows preferred) |
| `--danger` / `--danger-soft` | `#C42B2B` / `#FDECEC` | errors, destructive |
| `--success` / `--success-soft` | `#1F7A4D` / `#E7F6EE` | success |

Five pastel gradients, each with a meaning. Each has a `-from`, a `-to` and a solid `-ink` accent for icons:

| Gradient | Roles / meaning |
|---|---|
| `mint` | teachers, positive observations |
| `rose` | incidents, items awaiting review |
| `peach` | parents, children |
| `lavender` | admin, school office |
| `sky` | announcements, information, the super-admin |

**Rule:** text on any gradient is always `--ink`, never white, and every pair is checked for AA contrast in a unit test (§7).

### 2.2 Typography

Both fonts are already loaded with `next/font`.

| Role | Font | Size / weight |
|---|---|---|
| Display (site hero) | Manrope | 44–64px, 800, tight tracking |
| Page title | Manrope | 28–32px, 700 |
| Section and card title | Manrope | 18–20px, 700 |
| Body | Inter | 15–16px, 400/500 |
| Small, chips, meta | Inter | 12–13px, 500 |

- The Material Symbols icon font is removed in favour of Lucide (tree-shaken SVG).

### 2.3 Shape, elevation, motion

- **Radius:** pill (`9999px`) for buttons, chips, the bottom nav and icon buttons. `28px` for hero and gradient cards. `20px` for cards and list items. `14px` for inputs.
- **Elevation:** two soft shadows, `--shadow-card` (low and wide) and `--shadow-float` (bottom nav, dialogs, sticky header). Borders are used only where a shadow cannot work, such as inside tables.
- **Motion:**
  - `motion` (Framer Motion's successor) gives a 150–250 ms fade and 4–8px lift on cards entering, and gentle page transitions.
  - The marketing site has scroll-reveal sections.
  - Everything is disabled under `prefers-reduced-motion`.
  - No animation blocks interaction or delays content.

### 2.4 Illustrations

- Use a CC0 3D object set (3dicons.co or equivalent). The licence is checked and recorded in `public/illustrations/LICENSE.md` when downloaded.
- Use about 12 objects: book, pencil, bell, calendar, chat bubble, shield, lock, clipboard, star, megaphone, folder, check.
- Stored as optimised WebP at 2× in `public/illustrations/`, rendered with `next/image` and given empty `alt` (decorative).
- No people, characters or stock photos, which is consistent with the product-site content rules.

## 3. Component kit

Location: `src/components/ui/`, with one file per component and named exports.
- Variants use `class-variance-authority` and `clsx` with `tailwind-merge`.
- Behaviour-heavy parts wrap Radix primitives: `@radix-ui/react-dialog`, `-dropdown-menu`, `-tooltip`, `-toast`, `-tabs`, `-select` if needed, and `-slot` for `asChild`.
- The existing `Button`, `Card`, `Input` and `form-styles.ts` are replaced. Call sites migrate screen by screen (§5).

| Component | Purpose / notes |
|---|---|
| `Button` | variants `primary` (black pill), `soft` (muted pill), `ghost`, `danger`; sizes `sm`/`md`/`lg`; `loading` state with a spinner and `aria-busy`; `asChild` for links |
| `IconButton` | round, 44px minimum; requires `label` (used as `aria-label` and tooltip) |
| `Card` | white, 20px radius, `--shadow-card`; optional header and actions slot |
| `GradientCard` | hero card; prop `tone` (mint, rose, peach, lavender, sky); optional illustration, eyebrow, title, meta chips and action |
| `StatCard` | admin dashboard number tile: tone, label, value, link |
| `Chip` | pill tag with optional icon (date, time, status); tones match the gradients plus neutral |
| `Avatar` | initials on a tone background (no photos stored); sizes; `AvatarStack` |
| `PageHeader` | title, optional subtitle, back button, actions |
| `BottomNav` | floating pill nav for parent and teacher on screens under `md`; active tab is black and expanded with a label; `aria-current` |
| `SideNav` | admin and super-admin sidebar on `lg` and up; a Radix Dialog drawer below |
| `NavRail` | slim icon rail for parent and teacher at `md` and up |
| `DataTable` | rounded card table; stacks into cards on mobile; header; empty-state slot; row actions menu |
| `Field` | label, control, hint and error wiring (`aria-describedby`, `aria-invalid`); controls `Input`, `Textarea`, `Select`, `Checkbox` |
| `Dialog` | Radix dialog with focus trap; `ConfirmDialog` for destructive actions |
| `Toast` | success and error after server actions (replaces inline "saved" text where it is transient) |
| `EmptyState` | 3D illustration, one sentence, one primary action |
| `Skeleton` | loading placeholders; used by each route's `loading.tsx` |

## 4. Layouts and screens

### 4.1 Portal shells

- **Parent and teacher** (`(portals)/parent/layout.tsx`, `teacher/layout.tsx`):
  - Top: a greeting with avatar ("Good morning, {first name}") and round icon buttons for the menu and sign out.
  - Content: maximum width about 720px.
  - Navigation: `BottomNav` on phones, `NavRail` from `md`.
  - Tabs:
    - teacher: Home, Classes, Log, Incidents
    - parent: Home, Children, Add child
- **Admin and super-admin:**
  - `SideNav` with icon and label, plus a top bar showing school name and profile menu.
  - Content: maximum width about 1200px.
  - Phone: a drawer.

The existing `components/layout/*` files (`BottomNav`, `Sidebar`, `TopHeader`, `ParentTopBar`, `TeacherTopBar`, `SignOutButton`) are replaced by the kit's shells.

### 4.2 Screens

Every route under `(portals)` and `auth` is restyled, keeping its data, actions and URLs. The key screens:

- **Teacher dashboard:**
  - a `GradientCard` (rose) for items sent back for changes, or mint "all caught up"
  - a list of today's classes as cards
  - a "Log an observation" primary action
- **Teacher incident form:** a step-style single card with large tap targets, in the order learner, type, details, review. It is still one server action and one form submit, so the existing behaviour is unchanged.
- **Admin dashboard:**
  - a row of `StatCard`s: awaiting review, learners, parents linked, staff
  - a review queue table
- **Admin review panel:**
  - staff note on the left; parent wording editor on the right
  - Approve (primary) and Send back (soft); stacked on mobile
- **Admin students, classes, staff and audit pages:** `DataTable`, filters as chips, search field.
- **Parent dashboard and child page:**
  - a peach `GradientCard` per child (name, class, latest update)
  - a timeline of approved updates with date chips
- **Super-admin:**
  - schools and demo requests in `DataTable`
  - status `Chip`s (new = sky, contacted = lavender, closed = neutral)
- **Auth pages** (login, signup, forgot, reset, set password, confirm):
  - split layout with a gradient panel and 3D illustration on one side and the form card on the other
  - the panel is hidden on phones
- **error.tsx and not-found.tsx:** an `EmptyState` with an illustration and a way back.

Every list, table and form has loading (`loading.tsx` with `Skeleton`), empty (`EmptyState`) and error states.

### 4.3 Product site (`(marketing)`)

- **Header:**
  - a floating pill bar, sticky with `--shadow-float`
  - logo; links How it works and Security & POPIA; Sign in or Go to dashboard; black pill Request a demo
  - mobile menu in a `Dialog`
- **Home:**
  1. **Hero:** display headline and sub-line as today, primary and ghost buttons, two tilted device frames with real screenshots (parent child page and teacher form) on a mint-to-peach gradient, and three floating 3D objects (CSS transform, static under reduced motion).
  2. **Problem:** three cards, each with a 3D object.
  3. **How it works:** four tone-coded role cards with screenshot frames; a horizontal snap-scroll row on mobile.
  4. **The review step:** a large card showing "staff note → approved summary" with a scroll-triggered arrow.
  5. **Privacy built in:** the only dark (`--ink`) section, with four icon bullets and a link to `/security`.
  6. **Closing call to action:** a full-width gradient card.
- **Security:** one card per safeguard, each with an icon. Copy is unchanged.
- **Demo:** a gradient pitch panel and the form in a white card. Form behaviour is unchanged.
- **Privacy and Terms:** a reading layout (about 70ch) with a table of contents.
- **Footer:** simplified, same links.
- **Screenshots:** recaptured with `npm run screenshots` after the app is restyled. A `DeviceFrame` component wraps them (CSS only).
- **SEO:** each page keeps its metadata, and a generated Open Graph image is added per page via `opengraph-image.tsx` (Next `ImageResponse`), using the gradient and headline.
- **Content rules unchanged:** no testimonials, logos or numbers; seed data only in screenshots; claims match the app.

## 5. Rollout

All work is on `feat/ui-redesign`, merged as stacked pull requests so each can be reviewed with Vercel preview links and screenshots.

| PR | Contents |
|---|---|
| 1. Foundations and kit | tokens, fonts, illustrations, every §3 component, component tests, kit preview page `/dev/kit` (returns `notFound()` when `NODE_ENV === "production"`) |
| 2. Auth and shells | auth pages; all four portal layouts and navigation |
| 3. Parent and teacher screens | |
| 4. Admin and super-admin screens | |
| 5. Product site | including recaptured screenshots and OG images |

- Old components are deleted in the PR that migrates their last caller.
- No database migrations are involved, so rolling back is a plain revert.

## 6. Accessibility

- AA contrast for all text and token pairs, enforced by a unit test over the token table.
- Visible `:focus-visible` ring (2px `--ink` with an offset) on every interactive element.
- Tap targets of 44px or more.
- `IconButton` requires a label.
- Navigation uses `aria-current`.
- Dialogs trap and restore focus (Radix).
- Form errors are announced (`aria-live` on the error summary; `aria-describedby` on fields).
- `prefers-reduced-motion` disables all Motion animations and floating objects.
- Decorative illustrations use `alt=""`; screenshots keep descriptive alt text.

## 7. Testing

- **Vitest and Testing Library** (adds `@testing-library/react` and `jsdom` for component tests only):
  - `Button` loading and disabled behaviour
  - `IconButton` requires a label
  - `Field` wires `aria-describedby` and `aria-invalid`
  - `BottomNav` marks the active tab
  - `Dialog` focus trap
  - token contrast test (every text and background pair is 4.5:1 or more; large display text 3:1 or more)
- **Playwright:**
  - All 60 existing end-to-end specs must pass. Selectors that break because the markup moved are updated to role and label queries, never to CSS classes.
  - New `tests/e2e/a11y.spec.ts` runs `@axe-core/playwright` on the home, security, demo and login pages and one dashboard per role; it requires no serious or critical violations.
  - New `tests/e2e/visual.spec.ts` captures each main screen at 375×812 and 1280×800. The images are attached to the pull request for review and are not a pixel-diff gate.
- **Lighthouse:** a manual run on the Vercel preview of PR 5, recorded in the pull request.
- **pgTAP:** unchanged (no database changes) and still run in CI.

## 8. Dependencies added

| Package | Why |
|---|---|
| `lucide-react` | icons |
| `motion` | animation |
| `class-variance-authority`, `clsx`, `tailwind-merge` | component variants |
| `@radix-ui/react-{dialog,dropdown-menu,tooltip,toast,tabs,slot}` | accessible primitives |
| dev: `@testing-library/react`, `@testing-library/user-event`, `jsdom`, `@axe-core/playwright` | tests |

## 9. Follow-ups (after this spec)

1. The four features, in order: CSV import (decided: own template; upload, preview, then confirm; all-or-nothing; update existing learners by admission number; adds a `grade` to classes), parent email alerts, announcements, grade-specific views. Each gets its own spec, built with this kit.
2. A website copy pass once the features ship.
3. Go-live configuration continues in parallel and is independent of this work:
   - Vercel deployment protection
   - Supabase Auth URLs, templates and SMTP
   - contact email
   - first super-admin
