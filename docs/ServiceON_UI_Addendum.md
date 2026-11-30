# ServiceON — Frontend / UI Addendum

**Note:** This is a SEPARATE document from `ServiceON_FRD.md`. Use this
only when you actually reach the frontend build (Landing Page + `/team`
dashboard) — don't hand this to the AI tool yet if you're still mid-way
through backend phases. Give it once you're ready to start frontend work,
alongside the main FRD.

---

## Where this fits in the original Phase Plan

The main FRD's Phase 1-9 are all backend services. There was no explicit
frontend phase — frontend work needs to be slotted in wherever you decide,
either as its own dedicated phase(s) after backend is far enough along, or
interleaved (e.g. build Landing UI once `auth-service` + `booking-service`
exist, so it has something real to connect to).

**Suggested approach:** once you're comfortable with however many backend
phases are done, add these as next phases (numbering doesn't need to match
the original FRD exactly — just insert them wherever makes sense given how
far you've progressed):

- Frontend foundation — scaffold `serviceon-frontend`, Tailwind + design
  tokens, shared `components/ui/` (button, card, badge, input)
- Static, fully responsive **Landing Page** (hero, services, pricing)
- **Auth UI** — Login/Register wired to `auth-service`, `middleware.ts`
  protecting `/team`, role-aware empty `/team` shell
- **Booking UI** — wired to `booking-service`
- **Payment UI** — Stripe Checkout flow
- **Team Dashboard UI** — full Admin/Ops/Support/Staff views inside `/team`
- Wire Socket.IO real-time into both Landing widget and Dashboard
- **Live Chat UI**, **AI Chat Widget UI**, **Voice UI** — once their
  respective backend services exist

---

## Design & UI Requirements

**Overall look:** Vibrant and colorful, but professional — not childish, not
corporate-boring either. Think along the lines of modern service-marketplace
apps (Urban Company, Zomato-style confidence in color use) rather than a
plain SaaS dashboard template.

- **Color palette:** One strong brand primary color + 1-2 vibrant accent
  colors, used deliberately (CTAs, status badges, highlights) — not every
  element competing for attention. Neutral grays for body text/backgrounds
  so the vibrant colors actually stand out.
- **Typography:** Clean, modern sans-serif, clear hierarchy (distinct sizes
  for hero/headings/body/labels) — not just one font-size for everything.
- **Landing page:** Hero section, service cards, pricing/discount callout,
  trust elements (how it works, testimonials placeholder), clear "Book Now"
  CTA repeated at sensible points, chat/voice widget visible but not
  intrusive (bottom-right, collapsible).
- **Team Dashboard (`/team`):** Clean, data-dense but not cluttered —
  role-based sections as cards/panels, the "Needs Attention" queue (see FRD
  section 5.2.4) visually distinct (e.g. warning-colored badge/border) so
  it's impossible to miss, status badges color-coded (assigned/accepted/
  in-progress/completed each a different color).
- **Fully responsive, mobile-first:** Every screen — landing AND dashboard —
  must work cleanly on mobile, tablet, and desktop. Standard breakpoints
  (e.g. Tailwind's `sm`/`md`/`lg`/`xl`). Staff in particular will likely use
  the dashboard from a phone on the move — their job view must be
  comfortable one-handed on a small screen.
- **Component consistency:** Build a small shared component set early
  (buttons, cards, badges, inputs) and reuse everywhere — don't hand-style
  each page independently.
- **Tech approach:** Tailwind CSS for styling (utility-first, responsive
  classes built in, fast to iterate) + a small set of shared components in
  `components/ui/`.

---

## How to use this with your AI tool later

When you're ready for frontend work, give the tool BOTH documents together:
"Here's the FRD (architecture/data/logic) and this UI addendum (design/
responsiveness rules) — build the frontend following both." Keep using the
same small-chunk, one-phase-at-a-time approach you've been using for backend.
