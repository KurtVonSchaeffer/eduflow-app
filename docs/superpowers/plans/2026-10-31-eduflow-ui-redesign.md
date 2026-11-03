# EduFlow UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the EduFlow app and product site one shared, playful, accessible visual system, and restyle every screen with it without changing behaviour or data.

**Architecture:**
- **Tokens:** new design tokens live in `src/styles/tokens.ts`, which is the source for the contrast test. They are mirrored in `src/app/globals.css` under `@theme inline`.
- **Kit:** a component kit in `src/components/ui/`, using `cva` variants, Radix primitives and Lucide icons, replaces the three ad-hoc components and `components/layout/*`.
- **Migration:** screens are migrated route group by route group. Old token names stay aliased in `globals.css` until the final cleanup task, so unmigrated screens never break mid-way.

**Tech Stack:** Next.js 16.2.3 App Router, React 19, Tailwind 4, `class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/react-*`, `lucide-react`, `motion`, Vitest with Testing Library and jsdom, Playwright with `@axe-core/playwright`.

**Spec:** `docs/superpowers/specs/2026-10-31-eduflow-ui-redesign-design.md`

## Global Constraints

- **No changes:** no database, migration, RLS, server action, query or URL changes.
- **Next.js:** this Next.js has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before using `loading.tsx`, `opengraph-image.tsx`, metadata or `next/image` APIs.
- **Keep everything the e2e tests depend on:**
  - every form control's `name` attribute
  - every button and link's accessible name
  - every heading's text
  - the `header`, `nav`, `aside` and `footer` landmarks
- **Selectors:** e2e selectors may only be changed to role or label queries, never to CSS classes.
- **Text on gradients:** always `--ink` (`#0E1116`). Text and background pairs must reach 4.5:1 or more; display text (24px+ bold) 3:1 or more.
- **Radii:** pill `9999px` for buttons, chips, bottom nav and icon buttons; `28px` for hero and gradient cards; `20px` for cards and list items; `14px` for inputs.
- **Tap targets:** 44px or more.
- **Focus ring:** `:focus-visible` is a 2px `--ink` outline with a 2px offset.
- **Motion:** 150–250 ms fade with a 4–8px lift; fully disabled under `prefers-reduced-motion`.
- **Icons:** Lucide only, and the Material Symbols font is removed by the end.
- **Illustrations:** CC0 3D objects only, no people. Use `alt=""` when decorative.
- **Marketing content rules:** no testimonials, logos or numbers; screenshots use seed data only; copy unchanged except where a layout needs it.
- **Dark mode:** out of scope.
- **Each PR branches from `main` after the previous one merges** (not stacked). Deleting a stacked base branch auto-closed PR #3 before, so this avoids it.
  - PR 1 = Tasks 1–6
  - PR 2 = Tasks 7–8
  - PR 3 = Tasks 9–10
  - PR 4 = Tasks 11–12
  - PR 5 = Tasks 13–15
  - PR 6 = Task 16 (cleanup and accessibility gates)
- **Done gate for every task:** `npm run lint && npm run typecheck && npm test` pass. For screen tasks, the listed e2e specs must also pass. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Memory limits (8 GB Mac):** never run `next dev` from Bash. Use the preview tool, `eduflow-dev` on port 3100. Run e2e with the Supabase stack started via Colima at 2.5 GiB.

## Review Focus

1. **Long names** (80-character learner names, 150-character school names, long email addresses) in cards, chips, nav headers and tables should truncate with an ellipsis and show the full text in a `title` attribute, never overflow or push buttons off-screen. Test: Task 3 `Chip`/`GradientCard` truncation test; Task 16 visual spec at 375px.
2. **A 320px-wide phone** should never scroll horizontally on any page. Test: Task 16 `visual.spec.ts` asserts `scrollWidth <= clientWidth` at 320×640 for every main route.
3. **After a server-side validation error, a form keeps the typed values and the field `name`s.** `Field` controls must forward `name`, `defaultValue` and `ref`. Test: Task 4 `Field forwards name and defaultValue`; the existing `marketing.spec.ts` demo-form error test.
4. **Empty data** (a parent with no linked children, a teacher with no classes, a new school with no learners) should show an `EmptyState` with one action, not a blank card. Test: Task 3 `EmptyState` render test; Task 9 and Task 11 e2e cases using a freshly invited teacher or a new school.
5. **Keyboard-only use:** Escape closes the mobile drawer, menu and dialogs and returns focus to the trigger, and every bottom-nav tab is reachable by Tab. Test: Task 5 `Dialog restores focus on Escape`; Task 6 `SideNav drawer closes on Escape`; Task 16 axe scan.

---

## PR 1: Foundations and kit (branch `ui/1-kit` from `main`)

### Task 1: Tokens, contrast check, `cn`, dependencies

**Files:**
- Create: `src/styles/tokens.ts`, `src/lib/contrast.ts`, `src/lib/cn.ts`
- Modify: `src/app/globals.css`, `package.json`, `vitest.config.ts`
- Create: `tests/unit/tokens.test.ts`, `tests/unit/contrast.test.ts`, `tests/unit/setup-dom.ts`

**Interfaces:**
- Produces:
  - `export type Tone = "mint" | "rose" | "peach" | "lavender" | "sky"`
  - `export const colors: Record<"canvas"|"surface"|"surfaceMuted"|"ink"|"inkMuted"|"line"|"danger"|"dangerSoft"|"success"|"successSoft", string>`
  - `export const gradients: Record<Tone, { from: string; to: string; ink: string }>`
  - `export const textPairs: Array<{ fg: string; bg: string; min: number; label: string }>`
  - `contrastRatio(fg: string, bg: string): number` (WCAG relative luminance, hex input)
  - `cn(...inputs: ClassValue[]): string` (`twMerge(clsx(...))`)
  - Tailwind utilities:
    - colours: `bg-canvas`, `bg-surface`, `bg-surface-muted`, `text-ink`, `text-ink-muted`, `border-line`, `text-danger`, `bg-danger-soft`, `text-success`, `bg-success-soft`
    - gradients: `bg-{tone}-from`, `to-{tone}-to`, `text-{tone}-ink`
    - shadows: `shadow-card`, `shadow-float`
    - radii: `rounded-hero` (28px), `rounded-card` (20px), `rounded-field` (14px)

- [ ] **Step 1: Install dependencies**

Run: `npm i lucide-react motion class-variance-authority clsx tailwind-merge @radix-ui/react-dialog @radix-ui/react-dropdown-menu @radix-ui/react-tooltip @radix-ui/react-toast @radix-ui/react-tabs @radix-ui/react-slot && npm i -D @testing-library/react @testing-library/user-event @testing-library/jest-dom jsdom @axe-core/playwright`
Expected: installs without peer-dependency errors.

- [ ] **Step 2: Extend Vitest so `.test.tsx` runs in jsdom**

In `vitest.config.ts`:
- change `include` to `["tests/unit/**/*.test.{ts,tsx}"]`
- add `environmentMatchGlobs: [["tests/unit/**/*.test.tsx", "jsdom"]]` (if this Vitest version has removed it, use a `projects` split instead)
- add `setupFiles: ["tests/unit/setup-dom.ts"]`

`setup-dom.ts` imports `@testing-library/jest-dom/vitest` only when `typeof window !== "undefined"`.

- [ ] **Step 3: Write the failing tests**

```ts
// tests/unit/contrast.test.ts
expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 1);
// tests/unit/tokens.test.ts
for (const p of textPairs) expect(contrastRatio(p.fg, p.bg), p.label).toBeGreaterThanOrEqual(p.min);
// every gradient stop is in textPairs with fg colors.ink, min 4.5
for (const t of ["mint","rose","peach","lavender","sky"] as const)
  for (const stop of ["from","to"] as const)
    expect(textPairs.some(p => p.fg === colors.ink && p.bg === gradients[t][stop])).toBe(true);
// globals.css mirrors tokens.ts
const css = readFileSync("src/app/globals.css", "utf8");
for (const v of [...Object.values(colors), ...Object.values(gradients).flatMap(g => [g.from, g.to, g.ink])])
  expect(css.toUpperCase()).toContain(v.toUpperCase());
```

- [ ] **Step 4: Run them and confirm they fail**

Run: `npx vitest run tests/unit/contrast.test.ts tests/unit/tokens.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 5: Implement**

Values in `tokens.ts`, taken from spec §2.1:
- `canvas #F6F7F9`, `surface #FFFFFF`, `surfaceMuted #EEF0F3`, `ink #0E1116`, `inkMuted #5B6270`, `line #E3E6EB`, `danger #C42B2B`, `dangerSoft #FDECEC`, `success #1F7A4D`, `successSoft #E7F6EE`
- gradients:
  - mint `#DDF5E8→#C6EBD9`, ink `#1F7A4D`
  - rose `#FCE1EA→#F7C9D8`, ink `#B4235A`
  - peach `#FFE8D6→#FFD3B5`, ink `#B5541B`
  - lavender `#E9E4FB→#D9D0F7`, ink `#5B3FC4`
  - sky `#DDEFFC→#C5E3FA`, ink `#1F64A8`

Tune any value that fails the test, and keep `globals.css` in sync.

`textPairs` contains:
- ink and inkMuted on canvas, surface and surfaceMuted (min 4.5)
- ink on every gradient stop (min 4.5)
- danger on dangerSoft and success on successSoft (min 4.5)
- white on ink (min 4.5)

In `globals.css`:
- Add the new variables and `@theme inline` entries.
- Set `body` to `bg-canvas text-ink font-body`.
- Add the global `:focus-visible` ring.
- Add a `@media (prefers-reduced-motion: reduce)` block that sets animation and transition durations to `0.01ms`.
- **Keep every existing variable**, but repoint the old ones at the new values (`--primary` → ink, `--background`/`--surface` → canvas/surface, `--on-surface` → ink, `--on-surface-variant` → inkMuted, `--outline-variant` → line, `--error` → danger), marked `/* legacy — removed in Task 16 */`.

- [ ] **Step 6: Run the unit suite**

Run: `npm test`
Expected: all pass, including the 56 existing tests.

- [ ] **Step 7: Commit** with the message `feat(ui): design tokens, contrast check, cn helper`.

### Task 2: Button and IconButton

**Files:**
- Create: `src/components/ui/button.tsx`, `src/components/ui/icon-button.tsx`, `src/components/ui/tooltip.tsx`
- Test: `tests/unit/ui/button.test.tsx`

**Interfaces:**
- Consumes: `cn`
- Produces:
  - `Button(props: ButtonHTMLAttributes & { variant?: "primary"|"soft"|"ghost"|"danger"; size?: "sm"|"md"|"lg"; loading?: boolean; asChild?: boolean; fullWidth?: boolean })`
  - `buttonVariants` (cva, reused by links)
  - `IconButton(props: ButtonHTMLAttributes & { label: string; icon: LucideIcon; variant?: "soft"|"ghost"|"primary"; size?: "md"|"lg"; asChild?: boolean })`: the label is required by type
  - `Tooltip({ content, children })`

Keep the old `src/components/ui/Button.tsx` for now. The new file is lowercase `button.tsx`, and old imports keep working until Task 16. **Case clash:** macOS is case-insensitive, so create the new lowercase files only after renaming the old ones to `legacy-button.tsx`, `legacy-card.tsx` and `legacy-input.tsx`, and update their imports (`grep -rl "components/ui/Button\|components/ui/Card\|components/ui/Input" src`).

- [ ] **Step 1: Rename the legacy files and update imports**, using `git mv` for each. Run `npm run typecheck`; expect a pass.
- [ ] **Step 2: Write the failing tests**

```tsx
test("loading disables and marks busy, keeps accessible name", () => {
  render(<Button loading>Save</Button>);
  const b = screen.getByRole("button", { name: /save/i });
  expect(b).toBeDisabled(); expect(b).toHaveAttribute("aria-busy", "true");
});
test("asChild renders a link with button styles", () => {
  render(<Button asChild><a href="/demo">Request a demo</a></Button>);
  expect(screen.getByRole("link", { name: "Request a demo" })).toHaveClass("rounded-full");
});
test("IconButton exposes its label", () => {
  render(<IconButton label="Open menu" icon={Menu} />);
  expect(screen.getByRole("button", { name: "Open menu" })).toBeInTheDocument();
});
test("size md is at least 44px tall", () => {
  render(<Button>Go</Button>);
  expect(screen.getByRole("button").className).toMatch(/\bh-11\b|\bmin-h-11\b/);
});
```

- [ ] **Step 3: Run and confirm failure**: `npx vitest run tests/unit/ui/button.test.tsx`, expecting FAIL.
- [ ] **Step 4: Implement**
  - `primary` = `bg-ink text-white`, `soft` = `bg-surface-muted text-ink`, `ghost` = transparent, `danger` = `bg-danger text-white`
  - all `rounded-full`, `md` = `h-11 px-5`
  - while loading, the spinner (Lucide `Loader2 animate-spin`) is shown before the children, and the children stay visible so the accessible name stays the same
- [ ] **Step 5: Run and confirm a pass**: `npm test`.
- [ ] **Step 6: Commit** with `feat(ui): Button, IconButton, Tooltip`.

### Task 3: Display components (Card, GradientCard, StatCard, Chip, Avatar, Skeleton, EmptyState, DeviceFrame) and illustrations

**Files:**
- Create: `src/components/ui/{card,gradient-card,stat-card,chip,avatar,skeleton,empty-state,device-frame,illustration}.tsx`
- Create: `public/illustrations/*.webp`, `public/illustrations/LICENSE.md`
- Test: `tests/unit/ui/display.test.tsx`

**Interfaces:**
- Produces:
  - `Card({ title?, actions?, className?, children })`: renders a `<section>`; the title is an `h2` by default, with a prop `as?: "h2"|"h3"`
  - `GradientCard({ tone: Tone; eyebrow?: string; title: string; titleAs?: "h1"|"h2"|"h3"; meta?: ReactNode; illustration?: IllustrationName; action?: ReactNode; children? })`
  - `StatCard({ tone: Tone; label: string; value: number | string; href?: string })`
  - `Chip({ tone?: Tone | "neutral" | "danger" | "success"; icon?: LucideIcon; children; title? })`
  - `Avatar({ name: string; tone?: Tone; size?: "sm"|"md"|"lg" })`: initials from the first letters of the first two words
  - `AvatarStack({ names: string[]; max?: number })`
  - `Skeleton({ className })`
  - `EmptyState({ illustration: IllustrationName; title: string; body?: string; action?: ReactNode })`
  - `DeviceFrame({ src, alt, width, height, tilt?: "left"|"right"|"none" })`
  - `type IllustrationName = "book"|"pencil"|"bell"|"calendar"|"chat"|"shield"|"lock"|"clipboard"|"star"|"megaphone"|"folder"|"check"`
  - `Illustration({ name, size, className })`: `next/image`, `alt=""`

- [ ] **Step 1: Get the illustrations**
  - Download the 12 objects listed above from 3dicons.co (CC0).
  - Verify the licence page states CC0 and record its URL and date in `LICENSE.md`.
  - Export at 512px and convert to WebP with `npx sharp-cli` or `sips` (quality 80).
  - Each file must be under 60 KB.
  - **If downloading needs permission, ask the user first** (filename, source and size).
- [ ] **Step 2: Write the failing tests**

```tsx
test("Chip truncates long text and keeps full text in title", () => {
  const long = "A".repeat(150);
  render(<Chip>{long}</Chip>);
  const el = screen.getByText(long);
  expect(el).toHaveClass("truncate"); expect(el.closest("[title]")).toHaveAttribute("title", long);
});
test("GradientCard title uses ink and truncates to 2 lines", () => {
  render(<GradientCard tone="peach" title="Thandi Mokoena" />);
  expect(screen.getByRole("heading", { name: "Thandi Mokoena" })).toHaveClass("text-ink", "line-clamp-2");
});
test("Avatar initials", () => { render(<Avatar name="thandi van der merwe" />); expect(screen.getByText("TV")).toBeInTheDocument(); });
test("EmptyState shows title and action", () => {
  render(<EmptyState illustration="folder" title="No learners yet" action={<a href="/admin/students/new">Add a learner</a>} />);
  expect(screen.getByRole("link", { name: "Add a learner" })).toBeInTheDocument();
});
test("StatCard with href is a link named by label and value", () => {
  render(<StatCard tone="rose" label="Awaiting review" value={5} href="/admin/incidents" />);
  expect(screen.getByRole("link", { name: /awaiting review.*5|5.*awaiting review/i })).toBeInTheDocument();
});
```

- [ ] **Step 3: Run and confirm failure.**
- [ ] **Step 4: Implement**
  - `GradientCard` background is `bg-gradient-to-br from-{tone}-from to-{tone}-to rounded-hero p-6`.
  - The illustration sits absolutely at the bottom right, at 96–140px, and is hidden on screens under 360px.
  - Use a static class map per tone, because Tailwind cannot see dynamic class names.
- [ ] **Step 5: Run and confirm a pass**: `npm test`.
- [ ] **Step 6: Commit** with `feat(ui): display components and 3D illustrations`.

### Task 4: Form fields

**Files:**
- Create: `src/components/ui/field.tsx` (Field, Input, Textarea, Select, Checkbox, FormError)
- Test: `tests/unit/ui/field.test.tsx`

**Interfaces:**
- Produces:
  - `Field({ label: string; hint?: string; error?: string | string[]; children: ReactElement; id?: string })`: clones its single child to add `id`, `aria-describedby` (hint and error ids) and `aria-invalid`
  - `Input`, `Textarea` and `Select`: `forwardRef` wrappers over native elements, styled `rounded-field bg-surface-muted h-11`, passing every native prop through, including `name` and `defaultValue`
  - `Checkbox({ label: ReactNode; ...InputHTMLAttributes })`
  - `FormError({ message?: string })`: `role="alert"`, used for form-level errors

These replace `src/components/ui/form-styles.ts` usages over time. `form-styles.ts` is deleted in Task 16.

- [ ] **Step 1: Write the failing tests**

```tsx
test("Field wires label, hint and error", () => {
  render(<Field label="Work email" hint="We'll reply here" error="Enter a valid email."><Input name="email" /></Field>);
  const input = screen.getByLabelText("Work email");
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input.getAttribute("aria-describedby")!.split(" ")).toHaveLength(2);
  expect(screen.getByText("Enter a valid email.")).toBeInTheDocument();
});
test("Field forwards name and defaultValue", () => {
  render(<Field label="School"><Input name="schoolName" defaultValue="Saint Jude's" /></Field>);
  expect(screen.getByLabelText("School")).toHaveAttribute("name", "schoolName");
  expect(screen.getByLabelText("School")).toHaveValue("Saint Jude's");
});
test("FormError announces", () => { render(<FormError message="Try again." />); expect(screen.getByRole("alert")).toHaveTextContent("Try again."); });
```

- [ ] **Step 2: Run and confirm failure.**
- [ ] **Step 3: Implement.** Use `useId()` for the default id.
- [ ] **Step 4: Run and confirm a pass**: `npm test`.
- [ ] **Step 5: Commit** with `feat(ui): accessible form fields`.

### Task 5: Dialog, ConfirmDialog, Toast

**Files:**
- Create: `src/components/ui/dialog.tsx`, `src/components/ui/toast.tsx`
- Modify: `src/app/layout.tsx` (mount `<Toaster />`)
- Test: `tests/unit/ui/overlay.test.tsx`

**Interfaces:**
- Produces:
  - `Dialog({ open?, onOpenChange?, trigger: ReactElement, title: string; description?: string; children })`
  - `ConfirmDialog({ trigger, title, description, confirmLabel: string; tone?: "danger"|"primary"; onConfirm: () => void | Promise<void> })`
  - `Toaster()` (client)
  - `toast(input: { title: string; tone?: "success"|"danger"; description?: string }): void`: a module-level store plus a subscribe pattern, so server-action callers in client components can call it

- [ ] **Step 1: Write the failing tests**

```tsx
test("Dialog restores focus on Escape", async () => {
  const user = userEvent.setup();
  render(<Dialog trigger={<button>Open</button>} title="Remove teacher"><p>Body</p></Dialog>);
  await user.click(screen.getByRole("button", { name: "Open" }));
  expect(screen.getByRole("dialog", { name: "Remove teacher" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Open" })).toHaveFocus();
});
test("ConfirmDialog calls onConfirm", async () => { /* click trigger, click confirmLabel, expect spy called once */ });
test("toast shows a status message", async () => {
  render(<Toaster />); act(() => toast({ title: "Teachers saved." }));
  expect(await screen.findByText("Teachers saved.")).toBeInTheDocument();
});
```

- [ ] **Step 2: Run and confirm failure.**
- [ ] **Step 3: Implement**
  - Radix Dialog overlay is `bg-ink/30 backdrop-blur-sm`; the content is `rounded-hero shadow-float`, full-width sheet at the bottom on screens under `sm`.
  - Toast uses Radix Toast, bottom centre, 4s.
  - **Do not replace existing inline success text that e2e asserts** (e.g. "Teachers saved."); toasts are additive.
- [ ] **Step 4: Run and confirm a pass**: `npm test`.
- [ ] **Step 5: Commit** with `feat(ui): dialog, confirm dialog, toast`.

### Task 6: Navigation, PageHeader, DataTable, kit preview page

**Files:**
- Create: `src/components/ui/{bottom-nav,nav-rail,side-nav,page-header,data-table}.tsx`, `src/components/ui/nav-types.ts`
- Create: `src/app/dev/kit/page.tsx`
- Test: `tests/unit/ui/nav.test.tsx`

**Interfaces:**
- Consumes: `IconButton`, `Dialog` primitives, `Avatar`
- Produces:
  - `type NavItem = { label: string; href: string; icon: LucideIcon; badge?: number }`
  - `isActive(pathname: string, href: string): boolean`: exact match or prefix plus `/`; a portal root item (e.g. `/teacher/dashboard`) matches only exactly
  - `BottomNav({ items: NavItem[] })` (client): `<nav aria-label="Primary">`, fixed bottom-centre floating pill, `md:hidden`. The active item is `bg-ink text-white` with its label shown and `aria-current="page"`; inactive items are icon-only with the label in `sr-only`.
  - `NavRail({ items })`: `hidden md:flex`, vertical, labels under icons
  - `SideNav({ items, header: ReactNode, footer?: ReactNode })`: `<aside>` with `hidden lg:flex`; below `lg`, an `IconButton label="Open menu"` opens a Radix Dialog drawer from the left containing the same `<nav>`
  - `PageHeader({ title: string; subtitle?: string; backHref?: string; actions?: ReactNode })`: the title is an `h1`
  - `DataTable<T>({ columns: { key: string; header: string; cell: (row: T) => ReactNode; className?: string; hideOnMobile?: boolean }[]; rows: T[]; rowKey: (row: T) => string; empty: ReactNode; caption: string })`: a real `<table>` inside a `Card` on `md` and up; below `md`, each row renders as a stacked card list (`<ul>`) with header/value pairs. `caption` is `sr-only`.

- [ ] **Step 1: Write the failing tests**

```tsx
test("isActive", () => {
  expect(isActive("/teacher/classes/abc", "/teacher/classes")).toBe(true);
  expect(isActive("/teacher/classes-old", "/teacher/classes")).toBe(false);
});
test("BottomNav marks the current tab", () => {
  mockPathname("/teacher/classes/1");
  render(<BottomNav items={[{label:"Home",href:"/teacher/dashboard",icon:Home},{label:"Classes",href:"/teacher/classes",icon:Users}]} />);
  expect(screen.getByRole("link", { name: "Classes" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
});
test("SideNav drawer closes on Escape", async () => { /* click "Open menu", expect dialog, Escape, expect focus on "Open menu" */ });
test("DataTable shows empty slot", () => {
  render(<DataTable caption="Learners" columns={[]} rows={[]} rowKey={() => ""} empty={<p>No learners yet</p>} />);
  expect(screen.getByText("No learners yet")).toBeInTheDocument();
});
```

Mock `next/navigation`'s `usePathname` with `vi.mock`.

- [ ] **Step 2: Run and confirm failure.**
- [ ] **Step 3: Implement the components**, then build `/dev/kit/page.tsx`. It renders every component and tone, and calls `notFound()` when `process.env.NODE_ENV === "production"`.
- [ ] **Step 4: Check the kit in the browser**
  - Run `npm test`.
  - Start the `eduflow-dev` preview, open `/dev/kit` at 375×812 and 1280×800, and confirm nothing overflows.
  - Check that Tab reaches every control with a visible ring.
  - Take screenshots for the PR.
- [ ] **Step 5: Commit** with `feat(ui): navigation, page header, data table, kit preview`.
- [ ] **Step 6: Open PR 1**
  - Push `ui/1-kit` and open a PR to `main` with the kit screenshots and the Vercel preview link.
  - **The user merges it.**
  - Afterwards, `git checkout main && git pull` and branch `ui/2-shells`.

## PR 2: Auth and portal shells (branch `ui/2-shells`)

### Task 7: Root layout and auth pages

**Files:**
- Create: `src/components/auth/auth-shell.tsx`
- Modify:
  - `src/app/layout.tsx`: drop the Material Symbols `<link>` only after Task 16 (it is still used by legacy screens); update `metadata` to title template `"%s · EduFlow"` and description "School-to-home communication your staff can trust."
  - `src/app/auth/{login,signup,forgot,reset,set-password,confirm}/page.tsx` and their form components
- Test: `tests/e2e/auth.spec.ts`, `parent-signup.spec.ts`, `launch-flow.spec.ts` (existing)

**Interfaces:**
- Produces: `AuthShell({ title: string; subtitle?: string; illustration: IllustrationName; tone: Tone; children; footer?: ReactNode })`
  - from `lg`: a two-column layout with a `GradientCard`-style panel (headline "EduFlow", one supporting line, the illustration) and the form in a `Card`
  - below `lg`: the form card only, with a small logo
  - the `h1` is `title`

- [ ] **Step 1:** Build `AuthShell`. Migrate each auth page and form to `AuthShell`, `Field`/`Input`, `Button` and `FormError`, keeping every `name`, label text, button text and heading. Swap `material-symbols` usages in these files for Lucide.
- [ ] **Step 2: Run the auth e2e tests**

Run: `npx playwright test tests/e2e/auth.spec.ts tests/e2e/parent-signup.spec.ts tests/e2e/launch-flow.spec.ts`
Expected: all pass.

- [ ] **Step 3: Check visually.** In the preview, check the login page at 320, 375 and 1280 widths, then take screenshots.
- [ ] **Step 4: Commit** with `feat(ui): auth pages on the new kit`.

### Task 8: Portal shells, error, not-found and loading

**Files:**
- Create: `src/components/shell/{mobile-shell,admin-shell,greeting}.tsx`, `src/components/shell/nav-items.ts`
- Modify: `src/app/(portals)/{admin,teacher,parent,super-admin}/layout.tsx`, every `error.tsx` and `not-found.tsx` under `(portals)`
- Create: `src/app/(portals)/{admin,teacher,parent,super-admin}/loading.tsx`
- Delete: `src/components/layout/*` once there are no imports left (check with `grep -r "components/layout" src`)

**Interfaces:**
- Consumes: `BottomNav`, `NavRail`, `SideNav`, `Avatar`, `IconButton`, `EmptyState`, `Skeleton`; the existing sign-out server action (find it inside `SignOutButton.tsx` and keep the same action and accessible name)
- Produces:
  - `nav-items.ts`, keeping hrefs exactly as the current layouts define them (read them first):
    - `teacherNav`: Home `/teacher/dashboard`, Classes `/teacher/classes`, Log `/teacher/incidents/new`, Incidents `/teacher/incidents`
    - `parentNav`: Home `/parent/dashboard`, Add child `/parent/add-child`
    - `adminNav`: Dashboard, Students, Classes, Staff, Incidents, Audit
    - `superAdminNav`: Dashboard, Demo requests (badge: count of new)
  - `MobileShell({ nav: NavItem[]; userName: string; roleLabel: string; children })`: header with `Greeting` ("Good morning/afternoon/evening, {first name}", Africa/Johannesburg hour), `Avatar` and the sign-out `IconButton`; main content `max-w-3xl mx-auto px-4 pb-28 md:pl-24`; `BottomNav` plus `NavRail`
  - `AdminShell({ nav; schoolName: string; userName: string; children })`: `SideNav`, top bar, main content `max-w-6xl`
  - `greetingFor(date: Date): "Good morning" | "Good afternoon" | "Good evening"`, pure and unit-tested (before 12, before 17, otherwise; Johannesburg time)

- [ ] **Step 1: Write the failing test** `tests/unit/greeting.test.ts`: `greetingFor(new Date("2026-10-31T05:00:00Z"))` gives "Good morning" (07:00 SAST); `T11:00Z` gives "Good afternoon"; `T16:00Z` gives "Good evening".
- [ ] **Step 2: Run, then implement until it passes.**
- [ ] **Step 3: Rewrite the four layouts and all error, not-found and loading files**
  - `error.tsx`: `EmptyState` with the illustration "bell", the existing message text and a retry button.
  - `not-found.tsx`: illustration "folder" and a link back to the portal home.
  - `loading.tsx`: a `PageHeader`-shaped skeleton plus three card skeletons.
- [ ] **Step 4: Run the full e2e suite**

Run: `npm run test:e2e`
Expected: all 60 pass. Any selector broken by moved markup is changed to a role or label query only.

- [ ] **Step 5: Check visually.** Take screenshots of the four portal homes at 375 and 1280, and check that the drawer works by keyboard.
- [ ] **Step 6: Commit and open PR 2.** Commit with `feat(ui): portal shells, error and loading states`. Push and open the PR; **the user merges**; then branch `ui/3-mobile` from `main`.

## PR 3: Teacher and parent screens (branch `ui/3-mobile`)

### Task 9: Teacher screens

**Files:**
- Modify: `src/app/(portals)/teacher/{dashboard,classes,classes/[id],students/[id],incidents,incidents/new,incidents/[id]}/page.tsx`
- Modify: `src/features/incidents/components/{IncidentForm,TeacherIncidentActions,IncidentDetailView}.tsx`
- Test: `tests/e2e/incidents-teacher.spec.ts`, `classes.spec.ts` (existing), plus a new case in `incidents-teacher.spec.ts`

**Screen designs (spec §4.2):**
- **Dashboard:**
  - a `GradientCard` with tone rose, title "{n} sent back for changes", linking to the incidents list filtered as today
  - or, when n = 0, tone mint, title "All caught up", illustration "check"
  - "Your classes" as a card list
  - primary `Button` "Log an observation" linking to `/teacher/incidents/new`
- **Incident form:** one `Card` with numbered section headings (1 Learner, 2 Type, 3 Details, 4 Review), large radio cards for the type, and `Field` controls. It is still one `<form>` with the same `name`s and the same submit text.
- **Lists:** `DataTable` with status `Chip`s, using the existing status labels and these tones: draft = neutral, submitted = sky, returned = rose, approved = mint.

- [ ] **Step 1: Write the new e2e case:** "a teacher with no classes sees an empty state".
  - Invite and activate a new teacher using the helpers already used in `staff.spec.ts`, then log in.
  - Expect `getByRole("heading", { name: "No classes yet" })`, plus the body text "Ask your school office to add you to a class."
- [ ] **Step 2: Run it and confirm it fails.**
- [ ] **Step 3: Migrate the teacher screens** to the kit as described. Replace `material-symbols` with Lucide in these files.
- [ ] **Step 4: Run the e2e tests**

Run: `npx playwright test tests/e2e/incidents-teacher.spec.ts tests/e2e/classes.spec.ts`
Expected: all pass, including the new case.

- [ ] **Step 5: Screenshots** at 375 and 1280.
- [ ] **Step 6: Commit** with `feat(ui): teacher screens`.

### Task 10: Parent screens

**Files:**
- Modify: `src/app/(portals)/parent/{dashboard,children/[id],add-child}/page.tsx`
- Modify: `src/features/guardians/components/GuardianList.tsx` and the add-child form component (find it with `grep -rl "add-child\|redeem" src/features src/app/\(portals\)/parent`)
- Test: `tests/e2e/parent-portal.spec.ts`, `parent-signup.spec.ts`, plus a new case

**Screen designs:**
- **Dashboard:** one peach `GradientCard` per child (title = child's name, meta = class `Chip`, latest-update date `Chip`, illustration "book"), linking to the child page.
- **Child page:** a `GradientCard` header plus a timeline (`<ol>`) of approved updates, each in a `Card` with a date `Chip` and the approved summary.
- **Add child:** a centred `Card` with the code `Field` and an illustration "star".

- [ ] **Step 1: Write the new e2e case:** "a parent with no linked children sees an empty state with Add child".
  - Use a freshly signed-up parent, following the flow in `parent-signup.spec.ts` but stopping before redeeming.
  - Expect `getByRole("link", { name: "Add a child" })`.
- [ ] **Step 2: Run it and confirm it fails.**
- [ ] **Step 3: Migrate the parent screens.**
- [ ] **Step 4: Run the e2e tests**

Run: `npx playwright test tests/e2e/parent-portal.spec.ts tests/e2e/parent-signup.spec.ts`
Expected: all pass.

- [ ] **Step 5: Screenshots, commit and open PR 3.** Take screenshots and commit with `feat(ui): parent screens`. Open PR 3; **the user merges**; branch `ui/4-admin`.

## PR 4: Admin and super-admin screens (branch `ui/4-admin`)

### Task 11: Admin screens

**Files:**
- Modify: `src/app/(portals)/admin/{dashboard,students,students/new,students/[id],classes,classes/[id],staff,incidents,incidents/[id],audit}/page.tsx`
- Modify: `src/features/{roster,classes,link-codes,incidents,staff}/components/*.tsx` (`ReviewPanel`, `StudentForm`, `WithdrawButton`, `LinkCodePanel`, `ClassForm`, `ClassStudentsEditor`, `ClassTeachersEditor`, staff components)
- Test: `tests/e2e/{roster,classes,staff,incidents-admin,launch-flow}.spec.ts`, plus a new case

**Screen designs:**
- **Dashboard:** a row of four `StatCard`s:
  - Awaiting review: rose, linking to `/admin/incidents`
  - Learners: lavender, linking to `/admin/students`
  - Parents linked: peach
  - Staff: mint, linking to `/admin/staff`

  Below them goes a "Review queue" `DataTable` (the same data the page already loads; add no new queries unless a count is not already available. If one is missing, use the existing query modules only).
- **Review panel:** a two-column grid on `lg` and up: the staff note in a `Card` on the left, the parent-wording `Field`/`Textarea` and actions on the right. Approve is the `primary` `Button`; Send back is `soft`. The columns stack below `lg`.
- **Students, classes, staff and audit:** `PageHeader` with actions (e.g. "Add learner" as a primary button link), filter `Chip` links, search `Input`, and a `DataTable`.
- **Destructive actions** (withdraw, revoke code, remove teacher): wrap them in `ConfirmDialog` **only if the e2e flow can still complete them by clicking the confirm button.** Update the spec with a `getByRole("button", { name: confirmLabel })` click.

- [ ] **Step 1: Write the new e2e case** in `roster.spec.ts`: "a new school with no learners shows an empty state".
  - Have the super-admin create a school and invite an admin, using the same helpers as `launch-flow.spec.ts`.
  - That admin visits `/admin/students` and expects `getByRole("heading", { name: "No learners yet" })` and `getByRole("link", { name: "Add a learner" })`.
- [ ] **Step 2: Run it and confirm it fails.**
- [ ] **Step 3: Migrate the admin screens.**
- [ ] **Step 4: Run the e2e tests**

Run: `npx playwright test tests/e2e/roster.spec.ts tests/e2e/classes.spec.ts tests/e2e/staff.spec.ts tests/e2e/incidents-admin.spec.ts tests/e2e/launch-flow.spec.ts`
Expected: all pass.

- [ ] **Step 5: Screenshots and commit.** Take screenshots at 375 and 1280, including the review panel, and commit with `feat(ui): admin screens`.

### Task 12: Super-admin screens

**Files:**
- Modify: `src/app/(portals)/super-admin/{dashboard,schools/[id],demo-requests}/page.tsx`, `src/features/schools/components/*.tsx`, `src/features/demo-requests/components/DemoRequestTable.tsx`
- Test: `tests/e2e/marketing.spec.ts` (demo request management), `launch-flow.spec.ts`

**Screen designs:**
- schools in a `DataTable`
- the create-school form in a `Card` (still pre-filled from `?name=`)
- demo requests in a `DataTable` with status `Chip`s: new = sky, contacted = lavender, closed = neutral
- each row expands with a native `<details>` showing the message, the note `Field` and the existing action buttons, with the same names

- [ ] **Step 1: Migrate the super-admin screens.**
- [ ] **Step 2: Run the e2e tests**

Run: `npx playwright test tests/e2e/marketing.spec.ts tests/e2e/launch-flow.spec.ts`
Expected: all pass.

- [ ] **Step 3: Screenshots, commit and open PR 4.** Commit with `feat(ui): super-admin screens`. Open PR 4; **the user merges**; branch `ui/5-site`.

## PR 5: Product site (branch `ui/5-site`)

### Task 13: Marketing header, footer and home page

**Files:**
- Modify: `src/app/(marketing)/{layout,page}.tsx`, `src/components/marketing/{SiteHeader,SiteFooter,RoleCard,Screenshot}.tsx`
- Create: `src/components/marketing/{hero,floating-objects,review-step}.tsx`
- Test: `tests/e2e/marketing.spec.ts` (existing)

**Interfaces:**
- Consumes: `Button`, `GradientCard`, `Card`, `DeviceFrame`, `Illustration`, `Dialog`
- Produces:
  - `FloatingObjects({ items: { name: IllustrationName; className: string }[] })` (client): a `motion` gentle float (±6px, 4–6s loop), and static when `useReducedMotion()` is true
  - `Reveal({ children })` (client): `motion` `whileInView` fade-up, once, and a no-op under reduced motion

Layout per spec §4.3:
- **SiteHeader:** a floating pill bar `sticky top-4 mx-auto max-w-6xl rounded-full bg-surface/80 backdrop-blur shadow-float`, keeping the `<header>` landmark and the same links and names. The mobile menu is a `Dialog` triggered by `IconButton label="Open menu"`.
- **Hero:** the `h1` text is unchanged; tilted `DeviceFrame`s use the existing `public/screenshots/parent-child.png` and the teacher form screenshot; the background is a mint-to-peach gradient; `FloatingObjects` shows book, bell and pencil.
- **Role cards:** a tone per role (office = lavender, teachers = mint, administrators = rose, parents = peach); the headings are unchanged; below `md`, a horizontal `snap-x` scroll row.
- **Privacy section:** `bg-ink text-white`, with the shield and lock illustrations.
- **Closing call to action:** a `GradientCard`.

- [ ] **Step 1: Build the components and rebuild the home page**, then rebuild the header and footer.
- [ ] **Step 2: Run the marketing e2e tests**

Run: `npx playwright test tests/e2e/marketing.spec.ts`
Expected: all pass (heading names, dead-link check, demo form, "Go to dashboard").

- [ ] **Step 3: Check visually.** Check the preview at 320, 375, 768 and 1280, and with reduced motion emulated. Take screenshots.
- [ ] **Step 4: Commit** with `feat(site): new header, footer and home page`.

### Task 14: Security, demo, privacy and terms pages, plus OG images

**Files:**
- Modify: `src/app/(marketing)/{security,demo,privacy,terms}/page.tsx`, `src/components/marketing/LegalPage.tsx`, `src/features/demo-requests/components/DemoRequestForm.tsx`
- Create: `src/app/(marketing)/opengraph-image.tsx` and `src/app/(marketing)/{security,demo}/opengraph-image.tsx`, plus `src/components/marketing/og.tsx` (a shared `renderOg(title: string, tone: Tone): ImageResponse`)
- Test: `tests/e2e/marketing.spec.ts`, plus a new case

Page designs:
- **Security:** one `Card` per existing section, each with a Lucide icon; copy unchanged.
- **Demo:** a two-column layout with a gradient pitch panel and the form in a `Card`. The form uses `Field`, keeping every `name`, the honeypot `hp_field`, the consent label and the success text.
- **Legal:** `max-w-[70ch]`, with a table of contents built from `h2`s; the draft notice is unchanged.
- **OG images:** 1200×630, gradient background, "EduFlow" plus the page title. Read the Next 16 docs for `opengraph-image` and `ImageResponse` first.

- [ ] **Step 1: Write the new e2e case:** "pages expose an Open Graph image".
  - For `/`, `/security` and `/demo`: `page.locator('meta[property="og:image"]')` has a `content` attribute.
  - Requesting that URL returns 200 with `content-type` `image/png`.
- [ ] **Step 2: Run it and confirm it fails.**
- [ ] **Step 3: Implement the pages and OG images.**
- [ ] **Step 4: Run the marketing e2e tests**

Run: `npx playwright test tests/e2e/marketing.spec.ts`
Expected: all pass.

- [ ] **Step 5: Commit** with `feat(site): security, demo and legal pages; OG images`.

### Task 15: Recapture screenshots and check Lighthouse

**Files:**
- Modify: `public/screenshots/*.png`; `scripts/capture-screenshots.ts` only if a selector it uses changed

- [ ] **Step 1: Recapture the screenshots.** With the seed loaded and the `eduflow-dev` preview running, run `npm run screenshots`. Expect the images to be regenerated in the new UI with seed data only, and check each one by eye.
- [ ] **Step 2: Build, commit and open PR 5**
  - `npm run build` should pass.
  - Commit with `chore(site): recapture product screenshots`.
  - Open PR 5.
  - Run Lighthouse (mobile) on the Vercel preview of `/`. The target is 90+ performance and 95+ accessibility; record the scores in the PR. If performance is under 90, fix image sizes, `priority` and `sizes` on the hero first.
  - **The user merges.** Then branch `ui/6-cleanup`.

## PR 6: Cleanup and accessibility gates (branch `ui/6-cleanup`)

### Task 16: Remove legacy code; add the a11y and responsive suites

**Files:**
- Delete: `src/components/ui/{legacy-button,legacy-card,legacy-input,form-styles}.tsx|ts`
- Modify: `src/app/layout.tsx` (remove the Material Symbols `<link>`), `src/app/globals.css` (remove the variables marked `legacy` and the `.material-symbols-outlined` rules)
- Create: `tests/e2e/a11y.spec.ts`, `tests/e2e/visual.spec.ts`
- Modify: `.github/workflows/ci.yml` only if the new specs need anything beyond the existing Playwright job (they should not)

**Interfaces:**
- `visual.spec.ts`:
  - for each route in `ROUTES` (public pages; login; one dashboard plus one detail page per role, using `login()` from `helpers.ts`), at 320×640, 375×812 and 1280×800:
    - assert `document.documentElement.scrollWidth <= document.documentElement.clientWidth`
    - attach `page.screenshot({ fullPage: true })` with `testInfo.attach`
  - no pixel diffing
- `a11y.spec.ts`:
  - pages: `/`, `/security`, `/demo`, `/auth/login`, `/admin/dashboard`, `/teacher/dashboard`, `/parent/dashboard`, `/super-admin/dashboard`
  - `new AxeBuilder({ page }).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze()`
  - expect `violations.filter(v => v.impact === "serious" || v.impact === "critical")` to equal `[]`

- [ ] **Step 1: Confirm nothing uses the legacy code**

Run: `grep -rnE "material-symbols|legacy-(button|card|input)|form-styles|var\(--(primary|on-surface|surface-container|outline-variant|secondary|tertiary)" src`
Expected: no matches. Migrate any leftovers first.

- [ ] **Step 2: Delete the legacy files, the font link and the legacy CSS variables.** Run `npm run typecheck && npm run build`; expect a pass.
- [ ] **Step 3: Write `a11y.spec.ts` and `visual.spec.ts`**, then run them.

Run: `npx playwright test tests/e2e/a11y.spec.ts tests/e2e/visual.spec.ts`
Expected: pass. Fix any violation or overflow in the owning component (not by disabling the rule).

- [ ] **Step 4: Run the full gate**

Run: `npm run lint && npm run typecheck && npm test && npm run test:db && npm run test:e2e`
Expected: everything passes: 263 pgTAP; unit = 56 existing plus the new ones; e2e = 60 existing plus 5 new cases plus the a11y and visual specs.

- [ ] **Step 5: Commit and open PR 6**
  - Commit with `chore(ui): remove legacy styles; add a11y and responsive gates`.
  - Open PR 6 with the visual-spec screenshots attached.
  - **The user merges.**
  - Update `docs/superpowers/2026-10-24-product-site-decisions.md`, adding a short "UI redesign" section with the illustration source and licence and the Lighthouse scores.
