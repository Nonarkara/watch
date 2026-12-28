# Home: editorial column grid

Owner-approved repair: boxes fit their information; keep the animated city,
credited art, typography, evidence, links and section sequence. No new palette.

Attention order: artwork → headline and browse action on its exit → evidence.
The city is the setting, not a map-based operating surface. Its gutters stay
visible; reading content stays on opaque theme-aware paper.

## Changes and preservation

- Align every section to the content shell; remove negative-margin bleed.
- Natural-width statistics, no equal stretched tiles and no orphan last counter.
- Keep all four evidence commitments in a named native disclosure.
- Keep the compact attention sampler; its ranking/source action opens, scrolls
  and focuses the detailed reading surface. No silent deletion of qualifiers.
- Object photograph and verdict form one group. Narrative and dossier/compare
  actions share a reading row below; long text cannot stretch an image column.
- Guide and curiosity links become reading rows; illustrated lists retain photos.
- Fixed-blue footer receipt uses constant white text in either theme.

## Executable evidence

`npm run verify:home` uses a real browser at 375×844, 390×844, 639×900, 640×900,
768×900, 1024×900, 1280×720, 1440×900 and 1728×900. Set `WATCH_BROWSER_BIN` when
agent-browser is not on PATH. `WATCH_BEFORE_URL` optionally records the old site;
`WATCH_PROOF_DIR` selects the screenshot and JSON receipt directory.

Task-specific gates: stats ≤125px wide; no one-item stat row; ledger ≤190px below
880px and ≤140px above; guide section ≤700px on phone and ≤440px otherwise;
illustrated hot list ≤920px on phone and ≤600px otherwise. Side-by-side Spotlight
photo-column slack ≤100px (only ≥880px; a stacked photo is not column slack).
Sections align to the opening within 2px; browse action stays on the first screen.
Ranking results receive focus and land at the viewport top within pixel rounding.
The original equal-track statistic layout is restored locally and must fail the
same width gate. Tests also open the commitments and check the dark footer.

These checks do not certify every user journey, every image source, or human
usability. Independent pixel review remains required; geometry receipts are not
permission to waive a visual defect.

## Screenshot regression: middle-page proximity

The owner rejected the middle section after the first geometry pass. Section-height
budgets alone missed five short dossiers stretched to the entire shell, counts
stranded on the right, and the Asia filter orphaned below a four-up list.

The dossier and Asia regions now share two independently sized working columns
from 960px; their source order stays unchanged on phone. Counts sit within 24px
of the actual name text (not merely its stretched DOM box). The Asia filter sits
outside the reference grid as its attached footer. Archive names wrap; all sampled
Home thumbnails require explicit reference matching. Missing/failed photos become text, not empty
frames. Source media remains in the dossiers; this sampler does not pretend a
brand headquarters or logo is a watch.

The browser gate measures the actual name ink with a Range, checks desktop column
width and shared row, and restores the expanding middle track to prove proximity
fails. It verifies archive image metadata and dispatches an image failure to test
the honest fallback. Capture `middle-*.png`, not only the first screen.

## November 26: attention wrapping and idle shelf reserve

Independent pixel review found five attention records wrapping as four plus one
at 1024px (194.6px strip height), and a 124px empty interval between the final
research ledger and footer. The modular ranking now uses five records together
from 960px, three plus two at tablet widths, and the existing phone list below
640px. Rank, identity, signal, and media status remain together; no record or
qualification was removed. Main reserves the old shelf clearance only while
the comparison shelf exists; the idle footer interval is now 40px.

`verify:home` rejects a singleton ranking row from 640px, a ranking over 150px
from 960px, and an idle footer interval over 48px. At 1024px it restores the
four-column layout and 100px bottom padding separately; both must fail.
These are default-text budgets, not height limits in the UI: enlarged text
and additional evidence remain free to wrap. Screenshots and real-browser
checks cover phone, tablet, desktop and breakpoint neighbors. The site-wide
receipt remains unchanged; these task budgets supplement rather than waive it.

## December 28: the camera leads

The owner made "Show me your watch" the hero. Attention order is now: headline →
the lens and its one coral button → evidence. This replaces the browse action as
the first action; `verify:home` measures `.lens-open`.

- Words and lens share a row from 550px. The lens is a third of the screen width,
  between 200px and 380px, so the headline never runs under it. From 420px to 549px
  the resting lens is a 280px band; below that it is a square.
- Sections follow the report's five questions under `h2.home-part` heads: What is
  it, What is it worth, What are its stories, Who wears it, How do we know. This
  supersedes "keep section sequence" above. No section was removed.
- "More makers" and "Six more ways in" open on demand (`.home-more`). The gate opens
  them before it measures their contents.
- The spatial check has no finding for `/` at its 104 widths, against the baseline
  recorded before this change.
