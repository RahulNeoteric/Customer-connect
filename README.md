# Neoteric Connect — Owner Portfolio & Re-Investment System

An owner-relationship system for a residential developer: who your owners are, what
their homes are worth, what is stopping you contacting them, and every dated reason to
pick up the phone.

The base starts **empty**. Load your own data through the import screen, or add owners one
at a time.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle into dist/
npm run preview  # serve the built bundle
```

## Design system

The UI follows the **Nexora** design system, so this drops in beside the other Nexora
modules without looking foreign:

- **Tailwind CSS**, utility classes only — no CSS-in-JS, no hand-written stylesheet
- **Class-based dark mode** (`darkMode: 'class'`), driven by
  [ThemeContext](src/context/ThemeContext.jsx). The saved theme is painted in
  `index.html` before React boots, so a dark-mode user never sees a white flash.
  Every colour utility ships a `dark:` variant — a `bg-white` without a paired
  `dark:bg-gray-800` is treated as a bug.
- **lucide-react** icons, exclusively
- **`ThemedSelect` / `ThemedDatePicker`** — there is no native `<select>` or
  `<input type="date">` anywhere in the app. Both render their popup through a portal
  positioned with `getBoundingClientRect()`, so a drawer's scroll container or a
  horizontally scrolling table cannot clip them.
- **Side drawers, not centred modals**, for every create/edit/details view
  ([Drawer.jsx](src/components/Drawer.jsx))
- **sweetalert2** for every confirmation — `window.confirm` and `alert` are never used
- Brand colour is fixed to `#f97316` and exposed as `--theme-primary` /
  `getThemeColor()`, so pointing it at a per-company record later is a one-line change
  in [ThemeContext](src/context/ThemeContext.jsx).

**First sign-in:** `admin@neoteric.local` / `neoteric123`. You are forced to change the
password immediately, and can then create the real accounts in the User Master.

## Where the data lives — read this before you rely on it

Everything is held in **this browser's local storage, on this machine**. There is no
server and no database.

- Clearing the browser's site data deletes everything.
- The data does not follow you to another computer or another browser.
- Storage is roughly 5 MB — thousands of owners, not unlimited.
- **Export a backup regularly** (Import & templates → Backup and data). That JSON file is
  the only copy that survives this computer.

The sign-in screen and the role matrix are a real access model — passwords are salted and
stretched with PBKDF2, and every screen checks the role before it renders — but they are
not a security boundary. Anyone with this laptop and its developer tools can read the
records regardless of who is signed in. Treat it as a locked filing cabinet in an office
you control. Genuine access control needs the data to live on a server.

## The screens

| Group | Screen | Purpose |
|---|---|---|
| Read | Command centre | Who is ready to re-invest, who must not be touched, what the base is worth |
| Read | Owner base | Every owner, scored, segmented, sortable and filterable |
| Read | Customer master | One owner in full, across eight tabs |
| Act | Trigger calendar | Dated reasons to make contact over 90 days, gate applied |
| Act | After-sales register | Every complaint, its ageing against SLA, and who owns the fix |
| Act | Resale & leasing | Owners who want to sell or let, the agency, the brokerage at stake |
| Act | Referral tree | The genealogy of owners who introduced other owners |
| Act | Portfolio statement | The customer-facing one-pager (printable to PDF) |
| Act | Statement send log | What each statement produced, and the dispute rate |
| Data | Import & templates | Download a template, fill it in Excel, upload it, commit |
| Data | Exceptions queue | Records already loaded that do not stand up |
| Data | Valuation register | The signed monthly note behind every gain figure |
| Data | Exit register | Owners who sold without you, and the commission foregone |
| Masters | Project master | Every project, its entity, and the note that prices its units |
| Masters | After-sales master | Complaint categories, SLAs, and the accountable team |
| Masters | User master | Who can sign in, their role, and the screens that role can open |
| Build | Scoring engine | Move the weights, watch the segments redraw live |
| Build | Field dictionary | Every field, with the named person accountable for capturing it |
| Build | Access & governance | Role matrix, DPDP obligations, retention policy |

## Getting your existing data in

1. **Import & templates → Download all templates in one workbook.** Each sheet carries one
   filled-in example row and a *How to fill this in* tab explaining every column and what
   will reject it.
2. Paste your data in. Delete the example row.
3. Drop the file back on the upload area. Nothing is stored yet.
4. Read the result: rows that pass, rows rejected, and why. **Download the rejected rows**
   — you get a spreadsheet with the reason against the original row number, so you fix the
   file rather than hunting for what broke.
5. **Commit.**

Order matters and is handled for you inside a single workbook: projects → users →
customers → complaints → mandates. Later sheets reference earlier ones.

Dates are read in the Indian convention. `19/05/2023`, `19-05-2023`, `2023-05-19` and a
real Excel date cell all mean 19 May 2023 — day first, never month first.

**Export the current base to Excel** writes the same column layout back out, so export →
edit in Excel → re-upload is a working round trip.

### What the importer will not do

| Rule | |
|---|---|
| `DEDUPE_PAN` | Deduplicate on PAN first, mobile second, never on name |
| `ONE_CUSTOMER_ID` | Two units on one PAN merge into one owner, across all entities |
| `UNIT_UNIQUE` | A unit number may appear once in the entire system |
| `REGISTRY_MANDATORY` | A unit without a date of registry is rejected, not imported |
| `NO_SILENT_FIX` | Nothing is rounded, coerced or adjusted to make a row pass |

A row where `rate × area − discount` does not equal the consideration is **held, not
adjusted**. The variance is either an unrecorded discount or a keying error, and you want
to know which before it reaches a customer's statement.

## The three rules that matter

**The contact gate runs before the score.** `GATE_ORDER` in
[src/lib/derived.js](src/lib/derived.js) is evaluated in strict order, first match wins:
exited → transfer in progress → litigation → open complaint → no marketing consent →
stale valuation. Any hit forces Segment C and suppresses all outbound, whatever the score
says.

**Valuation is resale-led, floored at circle rate, never the ask price.** A valuation note
older than 90 days automatically holds every owner in that project out of all outreach.
Re-noting a valuation in the Project Master rewrites the snapshot on every live unit in
that project and is written to the audit trail.

**Date of registry is mandatory.** It is the date the family legally owned the home, and
the House anniversary is computed from it. A birthday message is one of forty someone gets
that day; the anniversary of their registry is one nobody else in their life knows about,
and it is about the largest purchase the family has ever made. It is the only occasion in
this system that is simultaneously personal, financial, and exclusively yours to know.
Without the date, that call can never be made — so a record without one is rejected on
import and held in the exceptions queue if it arrives any other way.

## Occasions the system tracks

- **House anniversary** — from the date of registry, per unit, numbered ("4th year in GC-C-305")
- **Birthday** — the owner, with the age they are turning
- **Spouse / co-applicant birthday**
- **Wedding anniversary** — numbered
- **Children's birthdays** — up to three per record, each with the age they are turning
- **Booking and possession anniversaries**
- **Home loan closure** — when EMI capacity frees up
- **24-month LTCG / 54F window**

Every one is suppressed while the contact gate is closed, and returns automatically when
it clears.

## After sales

The eight categories customers actually map complaints to are seeded and fully editable:
Seepage / Dampness · Plaster / Crack / Paint · Tile / Flooring · Taps / Plumbing / Fitting
/ Flush · Wooden — Door / Windows · Electrical · AC · Others.

Each carries sub-categories, an SLA in days, a default severity and the owning team. The
register ages every complaint against its category SLA. An open complaint closes the
contact gate on that owner — no statements, no launch invitations, no birthday message —
and closing it reopens outreach the same day, with nobody having to remember.

The register reports the unrealised gain currently locked behind open complaints. That is
what makes service response a commercial conversation rather than a cost one.

## Resale & leasing

The other half of the exit register. An owner who wants to sell will sell; the only
question is whether you knew. Capture the intent at first mention, hand it to a named
agency, and track it through a nine-stage pipeline to close, withdrawal or loss.

Each mandate checks the owner's expected price against the project's valuation note and
flags an ask more than 10% over the comparable — the single most common reason a mandate
sits unsold for a year. Brokerage is computed per mandate (a percentage of the sale on a
resale, a number of months' rent on a lease) and rolled up into pipeline, earned and lost.

## Structure

```
src/
  lib/
    core.js        clock, formatters, live PROJECTS/ENTITIES registry, pickers
    storage.js     localStorage persistence, Date revival, backup export/restore
    auth.js        roles, the view/permission matrix, PBKDF2 hashing, session
    importer.js    Excel/CSV parsing, templates, per-sheet validation, error report, export
    intake.js      single-record validation, the exceptions queue, PAN merge
    aftersales.js  complaint categories, register, SLA ageing, gate projection
    resale.js      mandate pipeline, brokerage, ask-vs-valuation
    derived.js     position maths, contact gate, confidence, score, segments, triggers
    alerts.js      sweetalert2 wrappers — confirm, prompt, toast
    reference.js   field dictionary and access matrix (static tables)
  context/
    AppContext.jsx the single store: persisted document in, enriched base out
    ThemeContext.jsx dark mode and the brand colour
  components/
    Ui.jsx         cards, badges, banners, tables, meters, empty states
    Form.jsx       buttons, fields, inputs, form layout
    Drawer.jsx     the right-side drawer every create/edit view uses
    StatsCards.jsx the clickable KPI grid at the top of each list page
    Sidebar.jsx    floating rail, expand/collapse, portal flyout when collapsed
    Header.jsx     h-16 topbar, theme toggle, profile menu
    theme/         ThemedSelect, ThemedDatePicker
  views/           one file per screen; views/master/* for the eight master tabs
  index.css        Tailwind layers, theme variables, scrollbars, animations
```

### How state flows

```
localStorage document
   → complaints projected onto customers   (so the gate sees them)
   → enrich(customers, weights)            (score, segment, gate, gain, confidence)
   → base
```

Nothing derived is ever stored. Score, segment, gate, gain and data confidence are
recomputed from the document on every change, so they cannot drift out of sync with the
records they describe. Move a weight on the Scoring engine and every segment count, chip
and call list redraws from the same computation.

`PROJECTS`, `ENTITIES`, `TODAY` and `VAL_STALE_DAYS` are exported as `let` rather than
`const`. ES modules give importers a live binding, so when the store loads and calls
`setProjects()` every view that imports `PROJECTS` sees the new list without being
rewritten.

**Dates and JSON.** The codebase passes real `Date` objects around and compares them with
`<` and `-`. JSON has no date type, so a naive round trip would silently turn every date
into a string and every comparison would start lying. `reviveDates()` in
[src/lib/storage.js](src/lib/storage.js) walks the document on load and converts ISO date
strings back to `Date`. No legitimate string field in this schema is an ISO date, so the
match is unambiguous.

**Dates and time zones.** `D()` in [src/lib/core.js](src/lib/core.js) parses a bare
`yyyy-mm-dd` as **local** midnight. `new Date('2026-08-17')` is defined to mean UTC
midnight, which in IST is 05:30 on the 17th — later than local midnight. Every
"cannot be in the future" check would then reject today's own date, and nobody east of
Greenwich could record a registry or a complaint dated today. Date-only values here are
calendar days, not instants, and are parsed as such.

## Notes

- `xlsx` is pinned at 0.18.5, the last version published to npm. It carries known
  advisories (prototype pollution, ReDoS) that matter for untrusted uploads; here it only
  ever parses files your own staff supply on their own machine. If that changes, move to
  SheetJS's own registry for a patched build.
- The production bundle is ~870 KB because SheetJS is bundled whole. It is not code-split,
  since the import screen is core to the product.
