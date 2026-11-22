# Trip Planner website

> [!NOTE]
> **Notes and preferences:**
> Prefer pnpm over npm
> Do not git commit
> Do not hardcode API keys
> If unsure, ask me

## Stack

- Frontend: Astro with preact components
- Backend: Supabase free tier
- Hosting: Vercel
- Languages: Astro, CSS/CSS-like, TypeScript

## What it is:

This is meant to be a basic trip planner for small outgoings. Some of the features it should have:

- Total list of people with:
  - Which people will provide transport
  - cost division
  - the ability to group people based on their transport (3 groups for 3 cars/everyone solo/everyone in one car except one who is solo)
- Date of outgoing (very big, countdown of days left)
- ability to make polls for big decisions
- trip flow with:
  - Cost in each section
  - The people in each section (in case someone comes/exits between flow)
  - Time
  - Location (google maps url is fine)
  - Method of transport and anything else you see fit

## What it is NOT:

It is NOT supposed to be:

- A standalone trip planner (assisted by whatsapp chats, this is just to organize that info and share it with people)
- Primarily a multi-day planner: it will focus on one-day outgoings, with limited options for multiple days
- Anything with logins: strict no-login policy

## What it could have:

- mcp server `example.com/tripId/mcp`) and anything else you see fit

## platforms

Desktop & mobile, ensure mobile experience is good.

## how will no-login work?

```mermaid
flowchart TD

  E[Editors] --> H[Homepage]
  H -->|plan new trip| EP["Editing page example.com/tripId/edit"]
  EP --> S[Supabase]
  EP -->|Make view page| VP["Viewing page example.com/tripId/view"]
  E -->|Share view link| V[Viewers]
  V -->|open link| VP
  VP -->|fetch data| S
```

It’s ok if a viewer can change `/view` to `/edit` to gain editing access. It’s for internal use and they aren’t that smart

&nbsp;

## Explainations

Add an `EXPLAINATION.md` to show HOW you did some of the things, like I’m 5.

&nbsp;

## Decisions

Add a `DECISIONS.md` as well, to track every major decision the agent or I made, and why. 

## Continue Session

`agy --conversation=a3ce7786-7465-4ee8-be5e-a5d8be63bd2e`

&nbsp;

## Development

The app lives at the repo root (the Astro starter was moved up out of
`second-shell/`). Use `pnpm`.

```bash
pnpm install
pnpm dev          # http://localhost:4321
pnpm build
pnpm check        # astro check — keep this at zero errors
```

The dev server can also run in background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

### Conventions

- Trip data shape lives in `src/lib/types.ts`; bump `normaliseDoc` when adding fields.
- All storage goes through `src/lib/store.ts` (Supabase + localStorage fallback).
  Never call `localStorage` or Supabase directly from a component.
- Domain maths (money, cars, countdown) lives in `src/lib/compute.ts` and is pure.
- Styling is one hand-written `src/styles/global.css` with design tokens. No utility framework.
- Record any notable decision in `DECISIONS.md`.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
