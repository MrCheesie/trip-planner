# Explaination

How the pieces work, explained like you are five. (With diagrams, because
diagrams are easier than words.)

---

## 1. The big idea

A trip is a **piece of paper with a name on it**. The name is a short code, like
`k3m9xq2p`. That code goes in the web address:

```
example.com/k3m9xq2p/view    ← read-only, share this one
example.com/k3m9xq2p/edit    ← change things, keep this one
```

If you know the code, you can open the paper. If you do not know the code, you
cannot. There are about a trillion possible codes, so guessing one is like
guessing a stranger's phone number — possible in theory, not worth trying.

```mermaid
flowchart LR
  A[You press "Create trip"] --> B[App invents a code<br/>k3m9xq2p]
  B --> C[Paper saved in Supabase<br/>under that code]
  C --> D[You get two links]
  D --> E[Share /view with the group]
  D --> F[Keep /edit for yourself]
```

No password, no email, no account. The link **is** the key.

---

## 2. What actually gets saved

One row in one database table. The whole trip — people, cars, stops, polls,
money — is a single lump of JSON inside that row.

```mermaid
flowchart TD
  subgraph Supabase
    T["trips table"]
    T --> R1["id: k3m9xq2p<br/>data: { title, people, steps, polls, ... }"]
    T --> R2["id: 8fhd2mqq<br/>data: { ... }"]
  end
```

Why one lump instead of ten tables? Because a trip is small and always read and
written as a whole. One lump = one save = nothing to keep in sync. If we had ten
tables, saving a trip would be ten writes and one of them would eventually fail
halfway.

---

## 3. Typing is saving

There is no Save button. When you type:

```mermaid
sequenceDiagram
  participant You
  participant Screen
  participant Timer
  participant API as /api/trips
  participant DB as Supabase

  You->>Screen: types "Ana"
  Screen->>Screen: updates instantly (no waiting)
  Screen->>Timer: start 700ms countdown
  You->>Screen: types " Ana"
  Screen->>Timer: restart countdown
  Note over Timer: you stopped typing
  Timer->>API: PUT the whole trip once
  API->>DB: save
  DB-->>API: saved
  API-->>Screen: "saved"
```

Notice the extra stop: the browser never talks to Supabase directly. It talks to
this site's own little server, which holds the database key. That is why you can
view the page source and never find a credential in it.

The little dot at the top says `Saving…` then `Saved`. If you close the tab
mid-save, the browser is asked to finish the write first.

Why wait 700 ms? Because otherwise typing "Anastasia" would be eight separate
saves. One save for one burst of typing is kinder to the database and to your
battery.

---

## 4. The giant countdown

The number at the top is just subtraction:

```
how long until the trip = trip start time − right now
```

The page re-does that sum once every second, and again whenever you come back to
the tab (so a laptop that was asleep does not show yesterday's number).

It shows **days** while there is at least one day left, then switches to hours,
then minutes. Underneath, the exact days / hours / minutes / seconds tick down
so it always feels alive.

---

## 5. Splitting the money

Three steps, no magic:

1. **Add up the trip.** Every stop's cost, plus any extras (fuel, parking).
2. **Divide by people.** Everyone owes the same amount.
3. **Compare what they paid.**

```
total = 120
people = 4
share = 30 each

Ana paid 60  →  60 − 30 = +30   (owed 30 back)
Ben paid 20  →  20 − 30 = −10   (owes 10)
Cleo paid 40 →  40 − 30 = +10   (owed 10 back)
Dan paid 0   →   0 − 30 = −30   (owes 30)
```

Then "settle up" pairs the biggest person who owes with the biggest person who
is owed, over and over, until nobody owes anything:

```mermaid
flowchart LR
  Dan["Dan owes 30"] --> Ana["Ana is owed 30"]
  Ben["Ben owes 10"] --> Cleo["Cleo is owed 10"]
```

Two payments instead of six. Not always the mathematically fewest possible, but
always close, and always easy to explain in the group chat.

---

## 6. Filling the cars

Each driver says how many **spare** seats they have (not counting themselves).

The "Fill seats" button does this:

```mermaid
flowchart TD
  S[Start with everyone<br/>who needs a seat] --> C1{First car<br/>has a free seat?}
  C1 -->|yes| P1[Put them in]
  C1 -->|no| C2{Next car?}
  C2 --> P1
  P1 --> N{More people?}
  N -->|yes| C1
  N -->|no| Done[Everyone placed]
  C2 -->|no cars left| Warn["⚠️ Needs a ride"]
```

Anyone who does not fit is **shown in red**, not hidden. A person with no ride
is the single most important thing a trip planner has to tell you.

You can always override by hand with the "Riding with" dropdown — the app should
not argue with reality.

---

## 7. Polls

A poll is a question with options. A vote is a tiny note that says *"this person
picked this option"*.

- **Pick one** — picking a new option replaces your old answer.
- **Pick any** — each option is a separate yes/no.
- Click your own vote again to take it back.

Before you vote, you tell the app who you are from a dropdown. That is the whole
"login" — it is remembered for that trip on that device so you only do it once.

Votes are saved differently from everything else. Instead of writing the whole
trip back, the app:

1. fetches the newest copy of the trip,
2. adds **only your vote**,
3. saves it.

That way a vote never accidentally undoes someone else's edit. And because
several people vote at the same time after dinner, the page quietly refreshes
itself every 20 seconds so you can watch the bars move.

---

## 8. Why the link preview says the trip name

When you paste a link into WhatsApp, WhatsApp peeks at the page first and reads
its `<title>`.

The page is built on the server, and before sending anything it asks Supabase
"what is trip `k3m9xq2p` called?" — then writes the real name into the page
header. So the preview says **"Beach day · Trip Planner"** instead of a bare
URL. The same trick means the page is already full of content on the first
paint, with no loading spinner.

---

## 9. Preview mode (when there is no database)

If the Supabase keys are missing, the app does not break. It swaps the "save to
the internet" shelf for a "save in this browser" shelf, using `localStorage`.

You get the full app, a yellow banner explaining it, and a trip that only exists
on your machine. Perfect for trying things out; useless for sharing.

```mermaid
flowchart TD
  Q{Are the keys<br/>configured?}
  Q -->|yes| S[Save to Supabase<br/>shareable]
  Q -->|no| L[Save in this browser<br/>not shareable]
```

---

## 10. Where things live

```
src/
├── pages/
│   ├── index.astro              the homepage (hero + create + recent)
│   ├── credits.astro            /credits
│   ├── 404.astro                the "off the map" page
│   ├── api/trips/
│   │   ├── index.ts             list trips · create a trip
│   │   └── [id].ts              read a trip · save a trip
│   └── [tripId]/
│       ├── edit.astro           /k3m9xq2p/edit
│       └── view.astro           /k3m9xq2p/view
├── components/
│   ├── TripEditor.tsx           the editable trip (tabs)
│   ├── TripViewer.tsx           the shareable trip (polls votable)
│   ├── PeopleTab.tsx            names, transport, cars
│   ├── FlowTab.tsx              stop-by-stop plan
│   ├── PollsTab.tsx             create and edit polls
│   ├── MoneyTab.tsx             totals, split, settle up
│   └── useTrip.ts               load + autosave machinery
├── lib/
│   ├── types.ts                 what a trip looks like
│   ├── compute.ts               money, cars, countdown maths
│   ├── store.ts                 browser side — calls /api/trips
│   ├── serverStore.ts           server side — the only place Supabase is used
│   └── vote.ts                  how one vote is applied
└── styles/global.css            all the colours and shapes
```

`lib/store.ts` is the trick that makes preview mode possible: two
implementations (the API, or localStorage), one set of method names. The rest of
the app does not know or care which one it is talking to.

---

## 11. The 404 page

A 404 is what you get when the address does not match any page — a typo, an old
link, a trip that was never made. Astro looks for `src/pages/404.astro` and
serves it with a real 404 status, so browsers and search engines know the page
is missing rather than just weird.

The page is one panel:

- **The middle `0` is a compass.** The needle is an SVG group. One
  `pointermove` listener measures the angle from the dial's centre to your
  cursor and sets `transform: rotate(…)`. The dial is measured, not the needle,
  because the needle's own box turns as it rotates — measuring it would chase
  its own tail.
- **The `404` leans away from the cursor.** The same listener writes two CSS
  variables, `--px` and `--py` (roughly -0.5 to 0.5), and CSS turns them into a
  few pixels of `translate3d`.
- **The car drives the road that is drawn.** Both are the same SVG path: the
  visible dashes are a `<path>`, and the car is an `<animateMotion>` with
  `<mpath href="#lost-route">`. It cannot leave the lane, because there is only
  one lane.
- **Touch gets the still version.** The script only runs when the device reports
  a fine pointer and hover. `prefers-reduced-motion` also hides the car and
  turns off the drift and the fades.
- **Short landscape windows** switch to a two-column layout so the buttons do
  not fall below the fold.

No Preact here — the page is static HTML plus about forty lines of script, so it
stays useful if JavaScript fails.

---

## 12. What is deliberately missing

- **No login.** By design, forever.
- **No real-time collaboration.** Two people editing at once = last save wins.
  Polls are the exception.
- **No delete button.** Trips can only be deleted from the Supabase dashboard,
  so a mis-tap cannot destroy the plan.
- **No multi-day calendar.** One start date, optional end date. This is a
  day-out planner.
