# Packages 0–2 · local review

12 December 2026 · GPT-6.2 Sol · base 47ee11f · **not pushed or deployed**.

## Start here

Run `npm run dev -- --host 127.0.0.1 --port 4187` and open [Uncle Pom locally](http://127.0.0.1:4187/pom/). Use **Try the value lab**. The collection tab starts with a reported 2018 THB range and 0/14 qualifying current estimates. The midpoint illustration is off until chosen. The [14-watch ledger](POM-EVIDENCE-LEDGER.md) explains every gap.

For a personal scenario, open [the unlisted-watch path](http://127.0.0.1:4187/pom/?watch=unlisted#value-lab). Enter 10,000 as both starting value and purchase cost, leave growth at 0%, select **Enter my own seller fee**, enter 5%, enter 100 annual ownership reserve, and pick the two-year decision horizon. Read **$9,300 net in year 2**, **−$700 vs cost basis** and the price hurdle. The gross number is $10,000; the $500 exit fee and $200 ownership reserve are deducted once. Open **Full breakdown** for all five horizons. Clearing the fee or reserve hides net results. The name and amounts are session-only; no description/value is written to the URL. The public reference/mode is shareable.

For a registered reference, open its dossier and choose **Model holding periods**. Save it and follow **My Saved → Model saved watches**. An incomplete collection never silently treats unpriced watches as zero; a historical estimate needs consent before it drives a projection.

## Frozen numerical comparison

Baseline came from a git archive; both builds used `BUILD_DATE=2026-11-25 node scripts/build_indices.mjs` against the same card evidence. Run `node scripts/review-valuation-diff.mjs BEFORE.json public/data.json` to reproduce the field-level receipt. No source lots, FX rates, projections, media attachments or watch dossiers were added. The reviewed data artifact remains dated Nov 25 by design.

| Observation | Before | Candidate |
|---|---:|---:|
| Dossiers | 309 | 309 |
| Dossiers with comparable sale summaries | 29 | 29 |
| Estimates / non-stale at snapshot | 14 / 3 | 14 / 3 |
| Exact-reference media / any media | 22 / 197 | 22 / 197 |
| Home exact-reference claim | 197 | 22 |
| Changed estimated prices, premium percentages, or scarcity scores | — | 0 |
| Scarcity component disclosures | 0 | 309 |

Field diff: all 309 scarcity outputs get explicit input components and a corrected proxy limitation. One existing premium limitation stops claiming the direction of a difference against missing current retail. One-year historical cohort metadata/CPI boundary calculations use the same calendar cutoff; no snapshot values moved. Future listing and waitlist observations now do not affect prior dates. No new price, supply claim or historical return entered production.

## Route baseline / next verification

All routes share the static shell; pages that render reference data use the published register. Aliases retain their behavior. Recorded before screenshots cover Home, Register, Daytona dossier, Pom, Rehome and On Screen at 390/768/1440. Route existence is covered by test-routes; entries not exercised here are inventory, not a visual pass.

| Surface (routes) | Job / first useful action | Basis and important failure |
|---|---|---|
| Home / | Browse objects or a screen story | data.json, optional attention/sightings; exact vs related photo |
| /register, /brands | Filter a reference or maker | data.json; no match must not switch selected watch |
| /w/:id | Read sale evidence; model holding | Card snapshot, scope and source, absent/stale estimate |
| /compare | Compare selected references | Card snapshot + local selection; missing estimates not zero |
| /saved | Reopen watchlist or value lab | Local IDs + card snapshot, optional attention; stale/missing item |
| /pom | Identify reported watch or model sale | Voice TV reporting + register; 2018 price not current appraisal |
| /photos | Inspect catalogue configuration | Rolex TSV-derived catalog; asking/retail not sold |
| /marketplaces, /venues | Choose a venue/fee basis | Official fee schedules and dossier estimates; unverified seller fee |
| /auction, /auction-census | Inspect a lot or cohort | Census + FX snapshot, not candidate promotion |
| /signals, /patterns | Explore supply signals/traits | Index snapshot; proxy or coverage gap, not forecast |
| /economy, /labs | Explore economic assumptions | Card context and declared inputs; observations vs scenario |
| /discover, /starter | Find a reference worth reading | Editorial choices and register snapshot |
| /screen | Follow sighting and its source | Sighting snapshot; family-only and credited still distinctions |
| /watchmaking, /glossary | Look up a mechanism or term | Editorial/artifacts; source and credit intact |
| /bible, /guides, /guides/:slug | Open an essay or guide | Editorial bibliography; guide aliases redirect |
| /rehome | Draft a handover | Local form and optional card context; clipboard denial fallback |
| /data, /methodology, /paper | Audit a number, source or method | Data snapshot, intake, source ages and paper |
| /about, /resources, /legal | Identify project, sources and limits | Editorial/credit and terms, not market evidence |
| /live/* | Read fresh attention or health | Pages Function/KV; freshness separate from reviewed valuations |

## Release boundary

This is a local product review, not a production-ready assessment or broad MSH clearance. The next approved step would include release-specific snapshot aging, applicable hosted and full spatial gates, and owner approval of changed methodology and visual presentation. No new harvesting, runtime dependency upgrades, public user submissions, or package 3–6 work.

- Independent reviewer passed the scoped Pom opening, collection, fee basis, chart and scenario at 390/768/1440. First action remains visible; existing portraits and both charts remain. The scripted scenario also passed at 320/1024/1280; it restores the original desktop hero minimum and requires the geometry budget to fail. English only; no new language or external owner study.
- The source scan passed its P1 gate. Vendored render could not resolve Playwright as a project dependency; the browser proof used the installed Playwright directly without changing the dependency tree.
- The date audit found six existing month-only sale records, of which five are marked comparable. This pass did not invent missing lot dates or reclassify those sales. Review the source dates before approving a changed cohort policy.
