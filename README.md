# Welcome to Conductor

This is the starter project for Conductor, a macOS app for running multiple coding agents in parallel in isolated git worktree workspaces.

The app is intentionally tiny: a dependency-free `index.html` file plus a few static assets in `public/` — open it directly, no build or dev server needed. It also ships an optional Vercel Edge function (`api/meddpicc.js`) that renders a dynamic MEDDPICC image for Sigma; that part uses `npm install` and `@vercel/og` (see [Dynamic MEDDPICC Image](#dynamic-meddpicc-image-for-sigma)).

## How Conductor Uses This Project

Conductor creates each workspace as its own git worktree and branch. The checked-in `.conductor/settings.toml` tells Conductor how to prepare and run this starter app:

```toml
"$schema" = "https://conductor.build/schemas/settings.repo.schema.json"

[scripts]
setup = "true"
run = "open index.html"
```

When you create a workspace, setup succeeds immediately. When you click Run on macOS, Conductor opens the HTML file in your default browser.

## Local Development

Open the app directly:

```sh
open index.html
```

Edit `index.html`, then refresh the browser.

## Project Structure

- `index.html` contains the UI, styling, and interaction logic.
- `public/` contains static assets used by the page.
- `api/meddpicc.js` is a Vercel Edge function that renders the dynamic MEDDPICC image (see below).
- `lib/scorecard.js` is the shared, framework-free renderer used by the endpoint and the preview.
- `scripts/preview.mjs` renders sample PNGs locally for visual checks.
- `.conductor/settings.toml` contains the shared Conductor workspace scripts.
- `.context/` is available in Conductor workspaces for gitignored notes and handoff files between agents.

## Dynamic MEDDPICC Image (for Sigma)

Sigma can embed an image per table row by formatting a column as an **Image** whose value is a
URL. `api/meddpicc.js` renders a MEDDPICC scorecard PNG on the fly from URL parameters, so each
opportunity row can show how complete its MEDDPICC qualification is.

### Endpoint

```
GET /api/meddpicc
  ?m=captured&e=suggested&dc=gap&dp=gap&pp=gap&ip=captured&ch=captured&co=stale
  &score=3        # number left of "/8"; defaults to the count of `captured`
  &total=8        # denominator; default 8
```

The image has a **transparent background** so it sits cleanly in any Sigma cell.

The eight circle params, in order, are `m, e, dc, dp, pp, ip, ch, co` (Metrics, Economic Buyer,
Decision Criteria, Decision Process, Paper Process, Identify Pain, Champion, Competition). Each
accepts one of four states; an omitted or unknown value falls back to `gap`:

| State | Appearance | Meaning |
|---|---|---|
| `captured` | green ring + soft green fill | human-confirmed |
| `suggested` | purple ring + ✨ badge | AI (Scout) draft, awaiting review |
| `stale` | amber ring + 🕐 badge | captured but aging; re-confirm |
| `gap` | dashed gray ring, no fill | nothing captured |

### Preview locally

```sh
npm install
npm run preview      # writes /tmp/meddpicc-*.png
```

### Deploy to Vercel

```sh
npm i -g vercel      # if you don't have the CLI
vercel login         # interactive
vercel               # preview deployment -> gives a public URL
vercel --prod        # production
```

The static `index.html` is served at `/` and the function at `/api/meddpicc`. Confirm it works:
`curl -sI "https://<your-deployment>/api/meddpicc?m=captured&ip=captured&score=2" | grep -i content-type`
should report `image/png`.

### Wire it up in Sigma

On a table built on `dbt_sos.opportunities_enriched`, add a calculated column that builds the URL
and format that column as **Image**. We ship the **2-state** mapping (`captured` if a field has
content, else `gap`) because that is what the table supports today:

```
// per field (example: Champion). The 8 fields come from MEDPIC_PAYLOAD
// (metric, economic_buyer, decision_critera, opportunity_decision_process,
//  paper_process, identify_pain, champion) plus OPPORTUNITY_COMPETITOR for Competition.
If(IsNull([Champion]) or [Champion] = "", "gap", "captured")
```

Concatenate `https://<your-deployment>/api/meddpicc?` with each `&<code>=<state>` and
`&score=` = the count of `captured`. The `suggested` and `stale` states are already supported by
the endpoint for when Scout per-field status/freshness data becomes available.

## Learn More

- [Conductor docs](https://conductor.build/docs)
