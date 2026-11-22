# Decisions

Every choice that shaped this project, and the reason behind it. Newest first
within each area. If a decision gets reversed, add a new entry rather than
editing the old one.

---

## Storage & backend

### D1 — One `trips` table with the whole trip as JSONB

**Chosen:** `public.trips (id text primary key, data jsonb, created_at, updated_at)`.

**Why:** A trip is a small document (a few dozen people, stops and polls) that
one person reads and writes as a whole. A relational schema would mean ~6 tables
(`trips`, `people`, `steps`, `extras`, `polls`, `poll_options`, `poll_votes`),
seven round trips to load a page, and a migration every time a poll gains a
field. With JSONB the save is one row, the shape can evolve freely, and the
whole thing stays readable in the Supabase table editor.

**Cost we accept:** No relational queries (`"all trips where X"` needs
`jsonb` operators), and a save rewrites the whole document. Both are fine at
this size.

### D2 — Autosave with a 700 ms debounce

**Chosen:** Edits update local state instantly and are written after typing
pauses.

**Why:** A trip planner is a form. A save button is something people forget to
press. 700 ms is long enough to collapse a burst of keystrokes into one write
and short enough that nobody notices the delay. `pagehide` and tab-hide flush
any pending write.

### D3 — Last write wins, with one exception

**Chosen:** If two people edit the same trip at once, the later save overwrites
the earlier one. Poll votes are the exception: a vote re-reads the document,
applies just that vote, and writes it back.

**Why:** Real conflict resolution (revisions, merges, CRDTs) is a lot of
machinery for a link shared inside one friend group. Votes are the one write
that two people are likely to make at the same moment — everyone votes after
dinner — so they get the merge treatment.

### D4 — Local-storage fallback ("preview mode")

**Chosen:** If `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` are missing, the same
store interface is served from `localStorage`.

**Why:** It makes the app runnable with zero setup, keeps the UI testable, and
turns a missing-env-var mistake into a visible banner instead of a white screen.
It is not a sync engine — data does not leave the browser.

### D5 — The device's trip list lives in localStorage

**Chosen:** `trip-planner:my-trips` holds the ids of trips opened on this device.

**Why:** It is a convenience index, not data. Storing it server-side would need
accounts, which the product explicitly does not have.

---

## No-login security model

### D6 — The trip id is the password

**Chosen:** 8 characters from a 32-letter alphabet (`abcdefghijkmnpqrstuvwxyz23456789`),
~1.1 × 10¹² combinations, excluding look-alike characters.

**Why:** The spec says no logins and accepts that a viewer could switch `/view`
to `/edit`. An unguessable id is the only meaningful gate available, and the
alphabet makes a link survive being read aloud or typed from a screenshot.

**Accepted risk:** Anyone with an edit link can change the trip. Anyone with the
view link can vote. That is the product.

### D7 — RLS allows `anon` to read, insert and update; never delete

**Chosen:**

```sql
create policy "trips: anyone can read"   on trips for select to anon, authenticated using (true);
create policy "trips: anyone can create" on trips for insert to anon, authenticated with check (true);
create policy "trips: anyone can update" on trips for update to anon, authenticated using (true) with check (true);
-- no DELETE policy
```

**Why:** Every policy has to say "yes" to `anon` for a link-only product to
work — RLS here is a switch that must be explicitly flipped, not an access
control. Leaving out DELETE is free insurance: a mis-tap in the browser cannot
destroy a trip, only the Supabase dashboard can. It also means an attacker needs
a valid id *and* the dashboard to lose data permanently.

### D8 — Only the publishable key reaches the browser

**Chosen:** The site reads `SUPABASE_URL` + `SUPABASE_PUBLISHABLE_KEY` on the
server and passes them into the islands as props. `SUPABASE_SECRET_KEY` is never
imported anywhere.

**Why:** Supabase's secret key bypasses RLS entirely. Astro only exposes
`PUBLIC_`-prefixed vars to client code, and the secret has no such prefix, so it
cannot leak into a bundle. Verified by grepping `dist/` for the key value.

---

## Frontend

### D9 — SSR (`output: 'server'`) instead of static output

**Chosen:** `@astrojs/vercel` adapter, all pages rendered on demand.

**Why:** Trip ids are created at runtime, so `/[tripId]/edit` cannot be
prerendered with `getStaticPaths`. Rendering on the server also lets the page
fetch the trip title and write real `<title>` / Open Graph tags — which is the
difference between a link that previews nicely in WhatsApp and one that shows a
bare URL. The islands still fetch their own data, so the page is not slower.

### D10 — Preact islands, `client:load`, not `client:only`

**Chosen:** The editor and viewer are Preact components hydrated on load, with
the server-fetched document passed in as `initialDoc`.

**Why:** `client:load` means the first paint already contains the plan — no
spinner, no layout shift. It requires every component to render deterministically
on the server, which is why the countdown and the "next Saturday" default are
filled in after mount rather than during render.

### D11 — Sections are tabs, not separate pages

**Chosen:** One page with `Trip / People / Flow / Polls / Money` tabs.

**Why:** On a phone, scrolling a form that is six screens long loses people.
Tabs give each job a clear place, the counts in the tab labels show where work
is, and the state survives because nothing unmounts. Tabs are horizontally
scrollable so they never wrap into a second row.

### D12 — Hand-written CSS with design tokens, no UI framework

**Chosen:** One `global.css` with CSS custom properties.

**Why:** The whole app is a handful of components; a utility framework would
have been more config than code. Tokens (`--coral`, `--radius`, `--shadow`) keep
it consistent and make the "playful" direction adjustable in one place.

### D13 — Light and playful visual direction

**Chosen:** Warm cream background, white cards with 1.5 px borders, one bright
accent per section, sticker-like buttons that physically press down, Bricolage
Grotesque for headings and Inter for text.

**Why:** The user picked "light and playful". Chunky borders and a hard shadow
under buttons read as friendly and toy-like rather than corporate, and they
degrade gracefully if the Google Fonts request fails (system fallbacks).

### D14 — Mobile-first sizing

**Chosen:** 16 px inputs (prevents iOS zoom), 44 px minimum tap targets, sticky
header + sticky tabs, single-column grids below 560 px.

**Why:** This gets opened from a WhatsApp link on a phone, in a car, with one
hand.

---

## Domain logic

### D15 — Costs split evenly; settlement is greedy

**Chosen:** `total = Σ step costs + Σ extras`; share = `total / people`;
balance = `paid − share`; debts settled by repeatedly pairing the biggest debtor
with the biggest creditor.

**Why:** An even split is what a friend group actually does. Tracking "who ate
what" is a restaurant-bill problem, not a trip problem. The greedy settlement is
not provably minimal, but it is within one payment of it at these sizes and is
trivial to explain: "you three pay these two".

### D16 — Seat assignment is greedy, with manual override

**Chosen:** "Fill seats" walks the cars in order and drops unassigned passengers
into the first car with a free seat. Every passenger also has a "Riding with"
dropdown.

**Why:** Auto-assignment removes the boring work; the dropdown keeps the app
from arguing with reality ("Ana is riding with Ben because of the car seat").
Anyone left without a seat is shown as a warning, never silently dropped — that
is the one thing a trip planner must shout about.

### D17 — Polls: one person, one vote (or many, if multi-choice)

**Chosen:** Votes are `{optionId, personId}`. Single-choice replaces your
previous answer; multi-choice toggles each option. Voters identify themselves
with a dropdown, remembered per trip in localStorage.

**Why:** No logins means identity has to be self-declared. Remembering the
choice means a viewer only picks their name once. Results are shown as filled
bars with voter avatars so the group can see who is holding things up.

### D18 — One day is the default, multi-day is allowed

**Chosen:** `startsAt` is required, `endsAt` is optional.

**Why:** The spec says the product focuses on one-day outgoings with limited
multi-day support. Making the end date optional keeps the single-day case
frictionless while still allowing an overnight.

### D19 — Time is free text on flow steps

**Chosen:** `step.time` is a string like `"09:30"`, not a timestamp.

**Why:** People write "after lunch", "sunset", "TBD". Validating that into a
timestamp would reject the honest answer.

---

## Process

### D20 — No git commits

Per `AGENTS.md`. Work is left in the working tree for the user to review.

### D21 — Deferred: MCP server

The spec lists `example.com/tripId/mcp` as a "could have". Not built yet. The
JSONB document shape makes it straightforward later: one tool per document
section, reading and writing the same row.

---

## Later revisions

### D22 — No credential ever reaches the browser

**Chosen:** The client never talks to Supabase. It calls this site's own
`/api/trips` routes, which run on the server and hold the credentials.

**Why:** The original build passed the publishable key into the islands as a
prop, which put it in the page HTML. That is what Supabase's publishable keys are
*for*, but it means anyone can enumerate the API with their own tooling and the
only thing standing between them and the data is RLS. Moving access behind our
own routes gives one place to add rate limits, validation and logging later, and
keeps the credential off the wire entirely.

**Cost:** An extra network hop per read/write, and one more thing to deploy. Also
means the API routes are now the security boundary, so they validate ids and
sanitise documents on the way in.

**Still uses the publishable key, not the secret key**, so RLS remains a second
line of defence: a bug in a route cannot do more than the policies allow.

### D23 — Default currency is INR

**Chosen:** `emptyDoc()` and `normaliseDoc()` default to `INR`; the currency
picker lists INR first.

**Why:** The people using this are in India. Existing trips keep whatever they
were created with — changing someone's stored data to make a default look right
is not worth it.

### D24 — The view page has no route to the editor

**Chosen:** No "Edit" link, no "edit this trip" footer, on `/{id}/view`.

**Why:** The view link is the one that gets pasted into a group chat. A visible
path to editing invites the wrong tap. The editor still exists and still
auto-saves — it is just not advertised from the shared page. (The link model is
unchanged: someone who knows the URL can still reach it. This is about not
handing it out, not about locking it.)

### D25 — Credit where it belongs

**Chosen:** `/credits` page, and a one-line "Built by Alris Dhanwani" footer.

**Why:** Replaces the previous footer paragraph, which explained the `/view` and
`/edit` split to people who had already been given a link. A name is friendlier
and the credits page can carry the detail.

### D26 — The 404 page is a place, not an error message

**Chosen:** `src/pages/404.astro` is a full-bleed "off the map" panel: a dotted
map wash, a giant `404` whose middle `0` is a live compass, and a dashed road
with a little car driving along it. The compass needle points at your cursor,
and the digits lean away from it.

**Why:** A mistyped link is the most likely way anyone meets this page, so it is
worth making the dead end feel like part of the product rather than a browser
default. The reference was superlogical.com's 404 — a full-screen, interactive
panel with the message tucked in a corner — translated into this app's warm,
sticker-ish visual language.

**How:** Plain Astro markup, one small page script, and no framework island. The
car is an SVG `<animateMotion>` along the same path that is drawn on the page,
so it cannot drift out of the lane. The compass and parallax are a single
`pointermove` listener throttled with `requestAnimationFrame`.

**Cost / care:** The interaction is desktop-only by design (`hover: hover and
pointer: fine`); touch gets the static composition. `prefers-reduced-motion`
removes the car, the drift, the parallax and the entrance fades. Content is
plain HTML, so it is readable with JavaScript off. On short landscape windows
the layout switches to two columns so nothing falls below the fold.

**Wired or not:** Astro serves this page for any unmatched route, with a real
`404` status. A `/{id}/view` link whose trip does not exist still shows the
viewer's own inline "not found" message — that is a different state (the route
exists, the data does not) and it keeps the page usable if the trip appears
later.
