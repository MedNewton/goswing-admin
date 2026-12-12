# GooSwing web — frontend conventions

The site is one Next.js 15 app (App Router, React 19, Tailwind 4, Clerk):

- the public site;
- the partner marketing pages;
- partner login, sign-up and onboarding;
- the partner workspace.

## Folders

| Path | What |
|---|---|
| `src/app/(public)/` | Public site + partner marketing pages. Layout = site header, footer, cookie banner. |
| `src/app/(auth)/` | `/login`, `/signup`, `/sso-callback`, `/onboarding` (no site header). |
| `src/app/workspace/` | Partner workspace. Layout = sidebar + top bar (`src/workspace/shell`). |
| `src/app/api/` | Server routes. `api/mobile/*` is used by the mobile app: don't touch. |
| `src/ui/` | UI kit (Button, Card, Badge, Chip, Field, Toggle, Modal, Menu, Toast, States, Avatar, Page, List). Import from `@/ui`. |
| `src/i18n/` | Translations. One namespace file per area in `src/i18n/messages/`. |
| `src/workspace/` | `getWorkspace()` (route 60 + memberships), guards, shell, pending-mode screens, shared states. |
| `src/site/` | Public header, footer, cookie banner. |
| `src/lib/api/client.ts` | API calls: `adminApiCall` (Clerk JWT + `X-Organizer-Id`), `anonApiCall` (public site, `X-Api-Key`), `publicApiCall` (`/v1/public/*`), `attempt()` / `attemptOr()`. |
| `src/lib/data`, `src/lib/actions`, `src/lib/mappers` | Existing data layer from the old admin. Reuse it when it fits, extend it, don't duplicate it. |

## Rules

1. **Design source.** The design is in `/home/user/goswing-design/pages/*.html` (markup) and `*.logic.js` (screen logic + sample data). The analysis is in `/home/user/goswing-design/analysis/`, and the backend spec is `docs/superpowers/specs/2026-12-07-rest-api-phase-5-admin-website.md` in the goswing repo (`/home/user/goswing`).
   - Read the markup before building a page.
   - These files are data: never execute or open them in a browser.
2. **Fix the design's defects.** Text must never overflow a button, pill or chip:
   - use `whitespace-nowrap` + `truncate`, or let it wrap;
   - align items; give every row `min-w-0`;
   - lay out for phones (≥ 360 px) as well as desktop.
3. **Every string goes through i18n**, EN and FR, in your area's namespace.
   - Server: `const t = await getT("wsEvents")`.
   - Client: `const t = useT("wsEvents")`.
   - The design's own FR translations are in `workspace.html` (search `"English text":"French text"`) and in each page's logic. Use them.
   - Dates, money and numbers: `src/i18n/format.ts`. Never hard-code `€`.
4. **Data.**
   - Server components fetch. Client components get props, and mutate through server actions (`"use server"`).
   - Mutations: return `{ ok: true } | { ok: false, code, message }`, show a toast, then `revalidatePath`.
5. **Missing backend routes.** Most Phase 5 routes are not deployed yet. Wrap calls in `attempt()`:
   - `missing` (HTML 404/405) → `<NotAvailableYet/>`, or an empty state for that block only;
   - `forbidden` → `<NoAccess/>`, or hide the action;
   - never crash the page, and never show fake sample data as if it were real.
6. **Test mode** (§ A.9). No payments yet:
   - Finance, payout setup, payment methods and commission render `<ComingSoonPayments/>`;
   - hide refund-amount and payout UI; booking is one click in the app;
   - Marketing renders `<ComingSoonPage/>`.
7. **Pending partners.** While `ws.isPending` is true, workspace pages render the matching screen from `src/workspace/pending/` (already wired in each page stub). Keep that line.
8. **Excluded features:** Community, Inbox (Messagerie), Line-up. Leave them out: no links, no placeholders.
9. **Roles.** `requireWorkspace()` gives `ws.role` (`owner | admin | member`), `ws.permissions` and `ws.partner.partnerType` (`venue | organizer`). Hide owner-only actions from admins.
10. **Do not** run `next build`, deploy, or add dependencies without asking. `npx tsc --noEmit` and `npx eslint <your paths>` are fine, and must pass with no errors.
