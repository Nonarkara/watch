// Invariant self-check — smallest thing that fails if the index math breaks.
// Run: node scripts/test-invariants.mjs
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { computeAll, marketEstimate, priceChange } from "./lib/indices.mjs";
import { validateCard } from "./validate_card.mjs";
import { validateSightings } from "./validate_sightings.mjs";
import { isExcludedPortrait } from "./lib/portrait-evidence.mjs";

const BUILD = "2026-07-31"; // pinned — idempotence requires it
const steel6265 = JSON.parse(readFileSync(new URL("../data/cards/rolex-6265.json", import.meta.url), "utf8"));
assert.deepEqual(validateCard(steel6265, { buildDate: BUILD }), []);
const lot = steel6265.market_evidence.lot_observations[0];
const invalidLot = structuredClone(steel6265);
invalidLot.market_evidence.lot_observations.push({ ...lot, date: "2026-06-31", url: lot.url + "#result" });
assert.ok(validateCard(invalidLot, { buildDate: BUILD }).some((e) => e.includes("valid past or current day")));
assert.ok(validateCard(invalidLot, { buildDate: BUILD }).some((e) => e.includes("repeats an auction lot")));
const trackedLot = structuredClone(steel6265);
trackedLot.market_evidence.lot_observations[0].url = "https://example.com/auction/lot-152?currency=USD&utm_campaign=archive";
trackedLot.market_evidence.comps.push({
  date: lot.date, price_usd: lot.amount, venue: "other_auction",
  url: "https://example.com/auction/lot-152/?utm_source=results&currency=USD",
});
assert.ok(validateCard(trackedLot, { buildDate: BUILD }).some((e) => e.includes("repeats an auction lot")),
  "tracked URLs must not let the same lot appear as both a comp and an observation");
const publicCards = JSON.parse(readFileSync(new URL("../public/data.json", import.meta.url), "utf8")).cards;
const published6265 = publicCards.find((card) => card.id === steel6265.id);
assert.equal(published6265.lot_observations.length, 4);
assert.deepEqual(published6265.lot_observations.map((row) => row.currency), ["USD", "CHF", "CHF", "CHF"]);
assert.equal(published6265.comp_summary, null);
assert.equal(published6265.computed.estimate.value, null, "observed lots cannot create a valuation");
const laterJumbo = publicCards.find((card) => card.id === "patek-3700-11");
const earlierJumbo = publicCards.find((card) => card.id === "patek-3700-1a");
assert.deepEqual(laterJumbo.lot_observations.map((row) => [row.date, row.currency, row.amount]), [
  ["2026-06-14", "USD", 228600], ["2026-06-13", "USD", 355600],
  ["2026-05-31", "HKD", 762000], ["2026-05-30", "HKD", 952500], ["2026-05-10", "CHF", 146050],
]);
assert.equal(laterJumbo.comp_summary, null);
assert.equal(laterJumbo.computed.estimate.value, null);
assert.equal(earlierJumbo.lot_observations, undefined, "later Nautilus lots must not attach to the 3700/1A");
const publishedSimplicity = publicCards.find((card) => card.id === "dufour-simplicity");
assert.deepEqual(publishedSimplicity.lot_observations.map(({ date, currency, amount }) => [date, currency, amount]), [
  ["2026-05-30", "HKD", 9461500], ["2022-11-06", "CHF", 1022200], ["2020-11-08", "CHF", 1361000],
]);
assert.equal(publishedSimplicity.comp_summary, null, "unlike Simplicity configurations cannot form a comparable cohort");
assert.equal(publishedSimplicity.computed.estimate.value, null);
// Identical historical sales cannot become both ends of a one-year trend.
const historicalOnly = [100, 200, 300].map((price_usd, i) => ({
  date: `2025-0${6 - i}-01`, price_usd,
}));
assert.equal(priceChange(historicalOnly, "2026-09-08", 1, {
  observations: { "2026-09": 110, "2025-09": 100 },
}).nominal_pct, null, "overlapping cohorts must refuse a trend");
const newmanCard = JSON.parse(readFileSync(new URL("../data/cards/rolex-6239-paul-newman.json", import.meta.url), "utf8"));
const tiffanyCard = JSON.parse(readFileSync(new URL("../data/cards/patek-5711-1a-018-tiffany.json", import.meta.url), "utf8"));
for (const suffix of ["/NY080121/1T", "hk24010.html"]) {
  assert.equal(tiffanyCard.market_evidence.comps.find(sale => sale.url.endsWith(suffix))?.comparable,
    false, "Tiffany charity and olive-green rows must not count as ordinary Tiffany Blue sales");
}
assert.ok(newmanCard.market_evidence.comps.some(sale => sale.url.endsWith("/lot-6460427") &&
  sale.price_usd === 226800 && sale.dial === "Paul Newman exotic" && sale.comparable !== false));
const op41 = JSON.parse(readFileSync(new URL("../data/cards/rolex-124300.json", import.meta.url), "utf8"));
const steelDaytona = JSON.parse(readFileSync(new URL("../data/cards/rolex-116520.json", import.meta.url), "utf8"));
assert.equal(steelDaytona.market_evidence.comparable_dial, "Black");
assert.ok(steelDaytona.market_evidence.comps.filter(sale => sale.comparable !== false).every(sale => sale.dial === "Black"));
const steelEstimate = marketEstimate(steelDaytona.market_evidence.comps, "2026-11-06");
assert.deepEqual([steelEstimate.value, steelEstimate.n, steelEstimate.venues], [25400, 3, 2]);
const batman = JSON.parse(readFileSync(new URL("../data/cards/rolex-116710blnr-batman.json", import.meta.url), "utf8"));
const batmanEstimate = marketEstimate(batman.market_evidence.comps, "2026-11-06");
assert.deepEqual([batmanEstimate.value, batmanEstimate.n, batmanEstimate.venues, batmanEstimate.as_of], [15240, 3, 2, "2026-10"]);
const daytona = JSON.parse(readFileSync(new URL("../data/cards/rolex-116500ln.json", import.meta.url), "utf8"));
const daytonaComps = daytona.market_evidence.comps.filter((sale) => sale.comparable !== false);
assert.equal(daytona.market_evidence.comps.find((sale) => sale.url.endsWith("/104/"))?.comparable, false);
assert.ok(daytonaComps.every((sale) => sale.dial === "Black"));
assert.ok(daytonaComps.some((sale) => sale.url.endsWith("/5556-54025.s") && sale.price_usd === 28750));
const milgauss = JSON.parse(readFileSync(new URL("../data/cards/rolex-116400gv.json", import.meta.url), "utf8"));
const milgaussPortrait = publicCards.find((card) => card.id === milgauss.id).media[0];
assert.equal(milgaussPortrait.match, "exact_reference");
assert.equal(milgaussPortrait.credit, "Mweavil");
assert.equal(milgaussPortrait.license, "CC BY-SA 3.0");
assert.match(milgaussPortrait.caption, /black dial and green sapphire/);
assert.doesNotMatch(milgaussPortrait.caption, /White Lotus|A Man in Full/);
const milgaussComps = milgauss.market_evidence.comps.filter((sale) => sale.comparable !== false);
assert.equal(milgauss.market_evidence.comps.find((sale) => sale.url.endsWith("/260795"))?.comparable, false);
assert.ok(milgaussComps.every((sale) => sale.condition.startsWith("Black dial")),
  "only black-dial Milgauss sales can price the black-dial dossier");
assert.ok(milgaussComps.some((sale) => sale.url.endsWith("/257562") && sale.price_usd === 11970));
const wrongDial = structuredClone(milgauss);
wrongDial.market_evidence.comps.find((sale) => sale.dial === "Z-Blue").comparable = true;
assert.ok(validateCard(wrongDial, { buildDate: BUILD }).some((error) => error.includes("dial must match")),
  "a hand-edited card must not bypass the comparable dial guard");
for (const [lot, color] of [["NY080424/1", "Turquoise"], ["260548", "Green"], ["260550", "Yellow"]]) {
  const sale = op41.market_evidence.comps.find((c) => c.url.endsWith(`/${lot}`));
  assert.equal(sale?.comparable, false, `${color} sale must not price the generic OP41`);
  assert.ok(sale.condition.startsWith(color), `the lot must disclose its ${color.toLowerCase()} dial`);
}
assert.equal(newmanCard.market_evidence.comps.find((c) => c.price_usd === 17752500).comparable, false,
  "celebrity-owned lot must remain outside ordinary valuation");
const resonance = JSON.parse(readFileSync(new URL("../data/cards/journe-resonance.json", import.meta.url), "utf8"));
for (const lot of ["230170", "225726"]) {
  assert.equal(resonance.market_evidence.comps.find((c) => c.url.endsWith(`/${lot}`))?.comparable, false,
    "the Souscription and Coppola RN lots must stay outside the standard RS valuation");
}
assert.ok(!resonance.market_evidence.comps.some((c) => c.url.includes("152081113")),
  "the Résonance charity result belongs in provenance, not in the market series");
assert.ok(resonance.provenance_events.some((event) => event.source_url.includes("152081113") && event.description.includes("SGD 4 million")),
  "retain the charity result in its original currency");
const simplicity = JSON.parse(readFileSync(new URL("../data/cards/dufour-simplicity.json", import.meta.url), "utf8"));
for (const [lot, result] of [["147960", "CHF 1,361,000"], ["232982", "HKD 9,461,500"]]) {
  assert.equal(simplicity.provenance_events.filter((event) => event.source_url.endsWith(`/${lot}`) && event.description.includes(result)).length, 0,
    "the structured auction result is the only price entry; provenance retains the story");
  assert.ok(!simplicity.market_evidence.comps.some((comp) => comp.url.endsWith(`/${lot}`) ||
    [1500000, 1210000, 1207287].includes(comp.price_usd)),
  "exceptional Simplicity lots and their secondary USD quotes must stay out of the comparable series");
}
const fixture = JSON.parse(readFileSync(new URL("./fixtures/test-card.json", import.meta.url), "utf8"));

// Curated image assignments — checked by invariant 13 below.
const IMAGES_FILE = new URL("../data/shared/images.json", import.meta.url);
const images = existsSync(IMAGES_FILE)
  ? JSON.parse(readFileSync(IMAGES_FILE, "utf8"))
  : {};
const shared = {
  cpi: { series: "CPIAUCSL", observations: { "2021-07": 272.184, "2025-07": 322.132, "2026-07": 330.0, "2026-06": 329.5 } },
  brand_production: { testbrand: { annual_units: 50000, source_url: "https://example.com", year: 2025 } },
  screen_sightings: { sightings: [] },
};

// fixture is a valid card
assert.deepEqual(validateCard(fixture, { id: "testbrand-tb1", buildDate: BUILD }), []);

const c1 = computeAll(fixture, shared, BUILD);
const c2 = computeAll(fixture, shared, BUILD);
assert.equal(c1.estimate.stale, false, "recent 12-month evidence remains eligible as a starting value");
const wideCohort = structuredClone(fixture);
wideCohort.market_evidence.comps = fixture.market_evidence.comps.slice(0, 3).map((comp, i) => ({
  ...comp,
  date: ["2022-09-01", "2023-01-01", "2026-06-01"][i],
}));
const wideEstimate = computeAll(wideCohort, shared, BUILD).estimate;
assert.equal(wideEstimate.window_months, 60);
assert.equal(wideEstimate.n, 3);
assert.equal(wideEstimate.as_of, "2026-06-01");
assert.equal(wideEstimate.stale, true, "a recent newest sale must not make a broad cohort current");
assert.match(wideEstimate.limitation, /Historical only/);
// 1. Idempotence: byte-identical recomputation
assert.equal(JSON.stringify(c1), JSON.stringify(c2), "computeAll must be deterministic");

// 2. Estimate honesty: fixture has 8 comps in 12mo → trimmed mean, with n/window/as_of
assert.equal(c1.estimate.method, "trimmed_mean_20");
assert.equal(c1.estimate.n, 8);
assert.ok(c1.estimate.value > 0 && c1.estimate.as_of, "estimate carries value + as_of");
assert.ok(c1.estimate.band[0] <= c1.estimate.value && c1.estimate.value <= c1.estimate.band[1], "value inside band");

// 3. Refusal below n=3: strip comps → no estimate, reason code, no fake numbers
const bare = { ...fixture, market_evidence: { comps: [], listing_observations: [] } };
const cBare = computeAll(bare, shared, BUILD);
assert.equal(cBare.estimate.value, null);
assert.equal(cBare.estimate.reason, "no_comps");
assert.equal(cBare.premium.value, null);
assert.equal(cBare.confidence.tier, null);
assert.equal(cBare.liquidity.tier, "Unknown");
assert.equal(cBare.attention.value, null);

// 4. Indices in range with k-of disclosure
for (const ix of [c1.scarcity, c1.collectibility]) {
  assert.ok(ix.value >= 0 && ix.value <= 100, "index in [0,100]");
  assert.ok(ix.k_of[0] >= 1 && ix.k_of[0] <= ix.k_of[1], "k_of disclosure present");
  assert.ok(ix.limitation.length > 10, "limitation string present");
}

// 5a. A still-in-production card priced off an old MSRP must flag the stale baseline
const inProd = structuredClone(fixture);
inProd.identity.produced = { start_year: 2016, end_year: null, discontinued: false };
inProd.retail.current_msrp_usd = null;
const cInProd = computeAll(inProd, shared, BUILD);
assert.equal(cInProd.premium.stale_baseline, true, "in-production + old MSRP must mark a stale baseline");
assert.match(cInProd.premium.vs, /^\d{4} retail$/, "stale baseline must not claim 'final retail'");
assert.match(cInProd.premium.limitation, /current retail is not on record.*unknown/i);
assert.doesNotMatch(cInProd.premium.limitation, /smaller|larger/, "unknown current MSRP provides no direction");
// discontinued or not, the newest price we hold is dated, never called final
assert.match(c1.premium.vs, /^\d{4} retail$/);

// 5. Premium math traces to inputs
const msrp = fixture.retail.msrp_history.at(-1).price_usd;
assert.equal(c1.premium.msrp_usd, msrp);
assert.equal(c1.premium.value, Math.round(((c1.estimate.value - msrp) / msrp) * 1000) / 10);

// 6. CPI-real change: nominal exists and real < nominal when CPI rose
assert.equal(c1.change_5y.n_now, 8);
assert.ok(c1.change_5y.nominal_pct != null && c1.change_5y.real_pct != null);
assert.ok(c1.change_5y.real_pct < c1.change_5y.nominal_pct, "inflation must reduce real gains when CPI rose");

// 7. Confidence tier re-derivable: 8 comps, 3 venues, fresh → B (needs ≥10/24mo for A)
assert.equal(c1.confidence.tier, "B");

// 8. Scarcity monotonicity: limited edition of 500 must score higher than unlimited, all else equal
const limited = structuredClone(fixture);
limited.scarcity_inputs.limited_edition = { is_limited: true, stated_size: 500, source_url: "https://example.com/le" };
assert.ok(computeAll(limited, shared, BUILD).scarcity.value > c1.scarcity.value, "limited > unlimited scarcity");

// 9. Non-comparable comps never reach the estimator: a $10M variant lot must not move the number
const variant = structuredClone(fixture);
variant.market_evidence.comps.push({ date: "2026-07-01", price_usd: 10000000, venue: "phillips",
  url: "https://example.com/variant", condition: "Special-dial variant, not the base reference", box_papers: "full_set", comparable: false });
assert.deepEqual(validateCard(variant, { id: "testbrand-tb1", buildDate: BUILD }), []);
const cVariant = computeAll(variant, shared, BUILD);
assert.equal(cVariant.estimate.value, c1.estimate.value, "comparable:false must not move the estimate");
assert.equal(cVariant.estimate.n, c1.estimate.n, "comparable:false must not inflate n");
// and a comparable:false comp without an explanation is rejected
const unexplained = structuredClone(variant);
unexplained.market_evidence.comps.at(-1).condition = null;
assert.ok(validateCard(unexplained, { id: "testbrand-tb1", buildDate: BUILD }).length > 0,
  "comparable:false without a reason must fail validation");

const repeatedLot = structuredClone(fixture);
const firstLot = repeatedLot.market_evidence.comps[0];
firstLot.url = "https://www.phillips.com/detail/rolex/NY080124/14";
repeatedLot.market_evidence.comps.push({
  ...firstLot, url: "https://phillips.com/detail/rolex/NY080124/14/?utm_source=newsletter#details",
});
assert.ok(validateCard(repeatedLot, { buildDate: BUILD }).some((error) => error.includes("repeats an auction lot")));
repeatedLot.market_evidence.comps.at(-1).url = "https://www.phillips.com/detail/rolex/NY080124/15";
assert.ok(!validateCard(repeatedLot, { buildDate: BUILD }).some((error) => error.includes("repeats an auction lot")),
  "different lots may have the same date and price");
firstLot.url = "https://jewelry.ha.com/itm/timepieces/wristwatch/rolex/a/5556-54121.s";
repeatedLot.market_evidence.comps.at(-1).url = firstLot.url + "?ic4=GalleryView&utm_source=newsletter#details";
assert.ok(validateCard(repeatedLot, { buildDate: BUILD }).some((error) => error.includes("repeats an auction lot")));

const owner = structuredClone(fixture);
const related = structuredClone(fixture);
related.id = "testbrand-tb2";
related.identity.reference = "TB2";
owner.market_evidence.comps = [{ ...firstLot, url: "https://www.phillips.com/detail/rolex/NY080124/14" }];
related.market_evidence.comps = [{ ...firstLot, url: "https://phillips.com/detail/rolex/NY080124/14/?utm_source=newsletter" }];
const comparableSaleOwners = new Map();
const registerOptions = { buildDate: BUILD, comparableSaleOwners };
assert.deepEqual(validateCard(owner, registerOptions), []);
assert.ok(validateCard(related, registerOptions).some((error) => error.includes(`already comparable on ${owner.id}`)),
  "the same lot cannot price a second dossier even when the URL differs");
Object.assign(related.market_evidence.comps[0], { comparable: false, condition: "A different reference, cited for context." });
assert.deepEqual(validateCard(related, registerOptions), [], "a related dossier may cite the sale as context");

// 10. Windowing: comp dated after buildDate is ignored, not counted
const future = structuredClone(fixture);
future.market_evidence.listing_observations = [
  ...(future.market_evidence.listing_observations || []),
  { date: "2027-01-01", active_count: 0, source_url: "https://example.com/future" },
];
future.scarcity_inputs.waitlist_evidence = [
  ...(future.scarcity_inputs.waitlist_evidence || []),
  { date: "2027-01-01", source_url: "https://example.com/future" },
];
assert.deepEqual(computeAll(future, shared, BUILD).scarcity, c1.scarcity,
  "future availability and waitlist observations cannot change an earlier index");
future.market_evidence.comps.push({ date: "2027-01-01", price_usd: 999999, venue: "ebay", url: "https://example.com/f", condition: null, box_papers: null });
assert.equal(marketEstimate(future.market_evidence.comps, BUILD).n, 8, "future comps excluded");
const thinFuture = structuredClone(future);
thinFuture.market_evidence.comps = [future.market_evidence.comps[0], future.market_evidence.comps.at(-1)];
const thinResult = computeAll(thinFuture, shared, BUILD);
assert.equal(thinResult.estimate.n, 1, "future sale must not inflate the refusal count");
assert.equal(thinResult.confidence.n, 1, "future sale must not inflate confidence without an estimate");
const centurySales = ["1910-01-01", "1911-01-01", "1912-01-01"]
  .map((date, i) => ({ date, price_usd: 100 + i, venue: "phillips" }));
assert.equal(marketEstimate(centurySales, BUILD).value, 101, "All records is not a rolling century");
const leapWindow = ["2023-02-28", "2023-03-01", "2023-08-01", "2024-02-29", "2024-03-01"]
  .map((date, i) => ({ date, price_usd: 100 + i, venue: "phillips" }));
const leapEstimate = marketEstimate(leapWindow, "2024-02-29");
assert.equal(leapEstimate.window_months, 12, "Feb 29 minus a year must clamp to Feb 28, not roll to March");
assert.equal(leapEstimate.n, 3, "the lower boundary is exclusive and the build date inclusive");
assert.equal(leapEstimate.value, 102);

// 10a. The Phillips art auction cannot enter any watch's market evidence.
{
  const cardDir = new URL("../data/cards/", import.meta.url);
  for (const file of readdirSync(cardDir).filter((name) => name.endsWith(".json"))) {
    const card = JSON.parse(readFileSync(new URL(file, cardDir), "utf8"));
    assert.ok(!card.market_evidence.comps.some((comp) => /NY010523/i.test(comp.url)),
      `${file}: Phillips NY010523 is an art auction, not a watch sale`);
  }
  for (const id of ["rolex-6239-paul-newman"]) {
    const card = JSON.parse(readFileSync(new URL(`${id}.json`, cardDir), "utf8"));
    const comps = card.market_evidence.comps.filter((comp) => comp.comparable !== false);
    const estimate = marketEstimate(comps, BUILD);
    assert.ok(estimate.n >= 2, `${id} must retain its supported sales`);
    assert.equal(new Set(comps.map((comp) => comp.url)).size, comps.length, `${id} must cite distinct sales`);
    if (estimate.n < 3) {
      assert.equal(estimate.value, null, `${id} cannot publish an estimate with two sales`);
      assert.equal(estimate.reason, "insufficient_comps");
    }
  }
}

// 10b. Fuzzy-matched Phillips comps route correctly: every fuzzy match is
// comparable:false (so the market estimate ignores it), carries a condition
// that names the harvested reference (so the dossier can show *why* it's
// excluded), and uses a phillips.com URL that points to a real lot. The
// fuzzy-matches.json file is the single source of truth for what's been
// promoted from the harvest queue.
{
  const { readdirSync, existsSync } = await import("node:fs");
  const matchesFile = new URL("../data/market/fuzzy-matches.json", import.meta.url);
  if (!existsSync(matchesFile)) {
    // No fuzzy-matches.json means the harvest hasn't been promoted yet;
    // the silent skip is fine, the next pipeline run will materialise it.
  } else {
    const matches = JSON.parse(readFileSync(matchesFile, "utf8"));
    assert.ok(matches.matches.length > 0, "fuzzy-matches.json should have at least one promotion");
    // Re-read every touched card and assert the promoted comps are honest.
    const cardFiles = readdirSync(new URL("../data/cards", import.meta.url))
      .filter((name) => name.endsWith(".json"));
    let promotedComps = 0;
    for (const file of cardFiles) {
      const card = JSON.parse(readFileSync(new URL(`../data/cards/${file}`, import.meta.url), "utf8"));
      const fuzzy = (card.market_evidence?.comps ?? []).filter((c) => c.fuzzy_match);
      for (const c of fuzzy) {
        promotedComps++;
        assert.equal(c.comparable, false,
          `${file} fuzzy comp must be comparable:false so the estimate ignores it`);
        assert.ok(/^https:\/\/www\.phillips\.com\/detail\//.test(c.url ?? ""),
          `${file} fuzzy comp URL must point to a real Phillips lot page`);
        assert.ok(typeof c.condition === "string" && /similar reference/.test(c.condition),
          `${file} fuzzy comp must carry a 'similar reference:' condition`);
        assert.ok(c.fuzzy_match.harvested_reference && c.fuzzy_match.match_level,
          `${file} fuzzy comp must preserve the harvested reference + match level`);
      }
    }
    assert.equal(promotedComps, matches.matches.length,
      `every fuzzy match in fuzzy-matches.json must land on a card (got ${promotedComps} comps, ${matches.matches.length} matches)`);

    // 10c. An FX-converted comp must carry its own provenance. A converted row
    // without {from, rate, rate_date, provider, original_display} reads on the
    // dossier as a native USD sale, which it is not. The ECB publishes on
    // business days only, so rate_date is frequently the day *before* sale_date —
    // the test asserts rate_date is on or before the sale, not equal to it.
    let fxRows = 0;
    for (const file of cardFiles) {
      const card = JSON.parse(readFileSync(new URL(`../data/cards/${file}`, import.meta.url), "utf8"));
      for (const c of (card.market_evidence?.comps ?? [])) {
        if (!c.fx_conversion) continue;
        fxRows++;
        const fx = c.fx_conversion;
        assert.ok(fx.from && fx.original_currency && fx.original_display,
          `${file} fx comp must name the source currency and the original hammer display`);
        assert.equal(fx.from, fx.original_currency,
          `${file} fx comp from/original_currency must agree`);
        assert.ok(Number.isFinite(fx.rate) && fx.rate > 0,
          `${file} fx comp must carry a positive numeric rate`);
        assert.ok(/central bank|ecb/i.test(fx.provider),
          `${file} fx comp must name a central-bank rate provider, got "${fx.provider}"`);
        assert.ok(fx.rate_date <= c.date,
          `${file} fx rate_date ${fx.rate_date} must be on or before the sale date ${c.date}`);
        // The USD figure must actually be the converted hammer, not a rounding
        // of the original — this catches a hardcoded or mis-copied rate.
        const expected = Math.round(fx.original_realized * fx.rate);
        assert.equal(c.price_usd, expected,
          `${file} fx comp price_usd must equal original_realized × rate`);
        assert.ok(!c.fuzzy_match || c.comparable === false,
          `${file} an fx-converted comp must never be comparable`);
      }
    }
    assert.ok(fxRows > 0, "at least one fx-converted comp must be on file (the HKD/CHF lots)");
  }
}

// These Phillips results must point to the actual lot, not the sale catalogue.
for (const [id, lot, price] of [
  ["rolex-1675", 14, 29210],
  ["rolex-16600", 13, 16510],
  ["patek-3700-1a", 8, 114300],
]) {
  const card = JSON.parse(readFileSync(new URL(`../data/cards/${id}.json`, import.meta.url), "utf8"));
  const comps = card.market_evidence.comps.filter((c) => /\/NY080124(?:\/|$)/.test(c.url));
  assert.equal(comps.length, 1, `${id} must not retain a duplicate or batch citation`);
  assert.ok(comps[0].url.endsWith(`/NY080124/${lot}`));
  assert.equal(comps[0].price_usd, price);
  assert.equal(comps[0].comparable, false);
}

// Recovered evidence must clear the floor without counting an exceptional lot.
for (const [id, lot, median] of [
  ["rolex-126610ln", "/121670", 13750],
  ["rolex-1675", "/5574-54114.s", 18750],
  ["rolex-1803", "/5556-54104.s", 13750],
  ["rolex-5513", "/5563-54121.s", 10625],
]) {
  const card = JSON.parse(readFileSync(new URL(`../data/cards/${id}.json`, import.meta.url), "utf8"));
  const comps = card.market_evidence.comps.filter((sale) => sale.comparable !== false);
  assert.ok(comps.some((sale) => sale.url.endsWith(lot)), `${id} must retain the reviewed lot`);
  assert.equal(new Set(comps.map((sale) => sale.url)).size, comps.length, `${id} must cite distinct sales`);
  if (comps.length === 3) {
    assert.equal(marketEstimate(comps, BUILD).value, median, `${id} three-sale median`);
  }
}

// 11. Screen exposure changes attention pressure, never scarcity.
{
  const redSub = JSON.parse(readFileSync(new URL("../data/cards/rolex-1680-red.json", import.meta.url), "utf8"));
  const sales = redSub.market_evidence.comps;
  assert.equal(sales.find((sale) => sale.url.endsWith("/62209"))?.comparable, false);
  assert.equal(computeAll(redSub, shared, BUILD).estimate.value, 20625);
  assert.equal(computeAll(redSub, shared, BUILD).estimate.stale, true);
}
{
  const hulk = JSON.parse(readFileSync(new URL("../data/cards/rolex-116610lv-hulk.json", import.meta.url), "utf8"));
  const sales = hulk.market_evidence.comps.filter((sale) => sale.comparable !== false);
  const estimate = marketEstimate(sales, BUILD);
  assert.ok(sales.some((sale) => sale.url.endsWith("/181738") && sale.price_usd === 22680));
  assert.equal(estimate.n, 3, "older Christie’s evidence must not widen a sufficient recent Hulk cohort");
  assert.equal(estimate.window_months, 24);
  assert.equal(estimate.value, 18125);
  const confidence = computeAll(hulk, shared, BUILD).confidence;
  assert.equal(confidence.n, 3, "confidence must count the sales used by the estimate");
  assert.equal(confidence.venues, 1, "a venue outside the estimate window must not upgrade its confidence");
  assert.equal(confidence.tier, "C");
  assert.ok(hulk.provenance_events.some((event) => event.source_url.endsWith("/233078") &&
    event.description.includes("CHF 17,780")));
  assert.ok(!sales.some((sale) => sale.url.endsWith("/233078")), "do not treat the CHF result as a USD sale");
}
const withScreen = { ...shared, screen_sightings: { sightings: [{
  media_type: "film", match_level: "exact_reference", matched_card_ids: [fixture.id],
}] } };
const cScreen = computeAll(fixture, withScreen, BUILD);
assert.equal(cScreen.attention.value, 20);
assert.equal(cScreen.attention.screen_count, 1);
assert.equal(cScreen.scarcity.value, c1.scarcity.value, "screen exposure must not alter scarcity");
assert.equal(cScreen.attention.pressure, Math.round(Math.sqrt(c1.scarcity.value * 20)));

// ─── sightings schema invariants ────────────────────────────────────────────
// The validator rejects bad data; the canonical screen data passes; the test
// fixtures exercise the positive + negative paths. We never let a malformed
// sighting reach the public dataset.
const sFx = JSON.parse(readFileSync(new URL("./fixtures/test-sightings.json", import.meta.url), "utf8"));

// positive: every well-formed fixture sighting passes
for (const key of ["synthetic_exact", "synthetic_family", "synthetic_iconic", "synthetic_orphan_rolex"]) {
  assert.deepEqual(validateSightings({ sightings: [sFx[key]] }), [], `expected ${key} to validate`);
}

// negative: missing source_url
{
  const errs = validateSightings({ sightings: [sFx.synthetic_missing_url] });
  assert.ok(errs.some((e) => e.includes("source_url")), "missing source_url must fail validation");
}

// negative: duplicate id
{
  const errs = validateSightings({ sightings: [sFx.synthetic_exact, sFx.synthetic_dup_id] });
  assert.ok(errs.some((e) => e.includes("duplicate")), "duplicate id must fail validation");
}

// negative: iconic still claiming a free-reuse licence — the design rule says
// iconic stills are always Promotional/editorial because the film studio owns
// the still. A "fair use, public domain" claim must be rejected.
{
  const errs = validateSightings({ sightings: [sFx.synthetic_fake_license_iconic] });
  assert.ok(errs.some((e) => e.includes("Promotional") || e.includes("free-reuse")),
    "iconic still with a fake free-reuse license must fail validation");
}

// The actual canonical screen data is valid
{
  const canonical = JSON.parse(readFileSync(new URL("../data/shared/screen_sightings.json", import.meta.url), "utf8"));
  const errs = validateSightings(canonical);
  assert.deepEqual(errs, [], `canonical screen data must validate — errors: ${errs.join("; ")}`);
  const published = JSON.parse(readFileSync(new URL("../public/data/screen_sightings.json", import.meta.url), "utf8"));
  const register = JSON.parse(readFileSync(new URL("../public/data.json", import.meta.url), "utf8"));
  const ids = new Set(register.cards.map(card => card.id));
  assert.deepEqual(published, canonical, "Screen snapshots must agree");
  for (const sighting of published.sightings) {
    for (const id of sighting.matched_card_ids) assert.ok(ids.has(id), `${sighting.id} links to missing dossier ${id}`);
  }
  assert.deepEqual(published.sightings.find(s => s.id === "tag-carrera-ryan-gosling-gray-man").matched_card_ids, [],
    "The 2022 three-hand Carrera sighting must not point to the 2023 Glassbox chronograph");
}

console.log("✓ all invariants hold");

// 12. Price band shelves on the best-available price and says which price it used.
import { marketBand } from "./lib/indices.mjs";
const BANDS = { bands: [
  { band: "Trophy", min_usd: 1000000 }, { band: "Blue chip", min_usd: 10000 },
  { band: "Accessible", min_usd: 2000 }, { band: "Entry", min_usd: 300 }, { band: "Everyday", min_usd: 0 },
]};
{
  const b = marketBand(fixture, c1.estimate, BANDS);
  assert.equal(b.band, "Blue chip", "fixture estimate ~$20k must land Blue chip");
  assert.equal(b.basis, "market estimate");
  // no comps + no msrp → no band, honest reason
  const noPrices = structuredClone(fixture);
  noPrices.market_evidence.comps = [];
  noPrices.retail = { msrp_history: [], current_msrp_usd: null };
  const cNo = computeAll(noPrices, shared, BUILD);
  assert.equal(cNo.market_band.band, null);
  assert.equal(cNo.market_band.reason, "no_price_basis");
  // retail-only card names the retail basis, never claims a market estimate
  const retailOnly = structuredClone(fixture);
  retailOnly.market_evidence.comps = [];
  const bR = marketBand(retailOnly, { value: null }, BANDS);
  assert.equal(bR.band, "Blue chip");
  assert.match(bR.basis, /retail/);
}
console.log("✓ price-band invariants hold");

// 13. Image fallback invariant — no URL in images.json should be shared by 3+
// different cards. A URL used by 2 cards is fine (a single photo legitimately
// covers a two-config Rolex family). 3+ means the same generic photo is
// standing in for unrelated watches, which is the "Certina shows a Patek" lie.
{
  const urlCounts = new Map();
  for (const [id, entry] of Object.entries(images)) {
    if (!entry?.file) continue;
    const u = entry.file;
    if (!urlCounts.has(u)) urlCounts.set(u, []);
    urlCounts.get(u).push(id);
  }
  const offenders = [...urlCounts.entries()]
    .filter(([, ids]) => ids.length >= 3)
    .map(([u, ids]) => ({ url: u, count: ids.length, sample: ids.slice(0, 5) }));
  if (offenders.length) {
    const detail = offenders.map((o) =>
      `  ${o.count}x  ${o.url.slice(0, 100)}\n    used by: ${o.sample.join(', ')}`).join('\n');
    assert.fail(`images.json has ${offenders.length} URL(s) used by 3+ cards. Each is a "Certina shows a Patek" lie. Re-run scripts/fix_fallback_images.mjs to repair.\n${detail}`);
  }
}
console.log("✓ no image fallback URL is shared by 3+ cards");

// 14. Cross-brand dup2 invariant — a photo of one brand must not stand
// in for a DIFFERENT brand (the JLC-perpetual-on-Lange lie). Same-brand
// family shares are allowed; cross-brand 2-shares are not.
{
  const brandForCard = new Map();
  const cardFiles = readdirSync(new URL('../data/cards', import.meta.url)).filter(f => f.endsWith('.json'));
  for (const cf of cardFiles) {
    const c = JSON.parse(readFileSync(new URL('../data/cards/' + cf, import.meta.url), 'utf8'));
    brandForCard.set(c.id, c.identity.brand);
  }
  const urlBrand = new Map();
  for (const [id, entry] of Object.entries(images)) {
    if (!entry?.file) continue;
    const u = entry.file;
    const brand = brandForCard.get(id) ?? 'unknown';
    if (!urlBrand.has(u)) urlBrand.set(u, new Set());
    urlBrand.get(u).add(brand);
  }
  const crossBrand = [...urlBrand.entries()]
    .filter(([, brands]) => brands.size > 1)
    .map(([u, brands]) => ({ url: u, brands: [...brands] }));
  if (crossBrand.length) {
    const detail = crossBrand.map(o => `  ${o.url.slice(0, 90)} — brands: ${o.brands.join(', ')}`).join('\n');
    assert.fail(`images.json has cross-brand image shares (one brand's photo standing in for another). Re-run scripts/fix_fallback_images.mjs to repair.\n${detail}`);
  }
}
console.log("✓ no cross-brand image shares in images.json");

// A licence permits reuse; it does not prove the subject is the named watch.
assert.ok(isExcludedPortrait('https://commons.wikimedia.org/wiki/File%3ACounterfeit%20Casio%20F-91W%20digital%20watch.jpg'));
assert.ok(isExcludedPortrait('https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/Counterfeit_Casio_F-91W_digital_watch.jpg/250px-Counterfeit_Casio_F-91W_digital_watch.jpg'));
assert.ok(isExcludedPortrait('/img/local-copy.jpg', images['anordain-model-1-midnight'].source_url));
assert.equal(isExcludedPortrait(images['ap-15202st'].file, images['ap-15202st'].source_url), false);
const portraitOutput = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8'));
const louisVariant = portraitOutput.cards.find(card => card.id === 'louis-richard-triple-detent-tourbillon')
  ?.variant_sales.find(sale => sale.url.endsWith('/232871'));
assert.equal(louisVariant?.date_basis, 'lot_date', 'Phillips session I confirms lot 108 sold on May 9');
assert.equal(louisVariant?.fx_conversion?.original_display, 'CHF3,968,000');
assert.equal(louisVariant?.fx_conversion?.date_basis, 'auction_start',
  'a verified sale date does not retroactively change the FX lookup basis');
for (const card of portraitOutput.cards) {
  for (const sale of card.variant_sales) {
    const fx = sale.fx_conversion;
    if (!fx) continue;
    assert(fx.original_display && fx.original_currency && fx.rate_date && fx.date_basis,
      `${card.id}: converted variants need both the native result and the rate basis`);
    assert(!card.notable_sales.some(comp => comp.url === sale.url),
      `${card.id}: excluded conversions must not enter the verified sale series`);
    if (fx.date_basis === 'auction_start') assert.equal(fx.reference_date, sale.date);
  }
}
const misleadingPortraits = portraitOutput.cards.flatMap(card => card.media
  .filter(media => isExcludedPortrait(media.url, media.source_url)).map(() => card.id));
assert.deepEqual(misleadingPortraits, [], 'excluded portrait assets must not publish');
assert.ok(portraitOutput.cards.find(card => card.id === 'ap-15202st')?.media
  .some(media => media.url === images['ap-15202st'].file), 'keep the sourced 15202ST portrait');
console.log('✓ rejected portrait assets stay out of the public dataset');

// Lessons: twelve questions, each on a real dossier, every fact with a source
// and a quote. (npm run lessons:verify checks the quotes against the pages.)
const lessons = JSON.parse(readFileSync(new URL('../data/shared/lessons.json', import.meta.url), 'utf8')).lessons;
assert.equal(lessons.length, 12, 'the course is twelve questions');
assert.equal(new Set(lessons.map(l => l.id)).size, 12);
assert.equal(new Set(lessons.map(l => l.watch)).size, 12, 'one watch per question');
for (const l of lessons) {
  assert.ok(portraitOutput.cards.some(card => card.id === l.watch), `${l.id}: no dossier ${l.watch}`);
  assert.ok(l.question.endsWith('?') && l.answer && l.think && l.look.length >= 2 && l.facts.length >= 4, `${l.id}: incomplete`);
  for (const item of [...l.facts, l.myth].filter(Boolean)) {
    assert.match(item.source.url, /^https:\/\//, `${l.id}: source url`);
    assert.ok(item.source.name && item.source.quote.length >= 12, `${l.id}: a fact needs a named source and a quote`);
  }
}
console.log('✓ twelve lessons, every fact sourced');

// A photo recorded as showing the wrong object must not come back.
const rejections = JSON.parse(readFileSync(new URL('../data/shared/photo_rejections.json', import.meta.url), 'utf8'));
const wrongPhotos = portraitOutput.cards.filter(card => card.media
  .some(media => media.url === rejections[card.id]?.file)).map(card => card.id);
assert.deepEqual(wrongPhotos, [], 'a photo of the wrong object must not publish');
console.log(`✓ ${Object.keys(rejections).length} wrong or missing photographs stay off their dossiers`);

// 15. Model-name channel guard — a published model name may not be a LINE.
// The auction census matches a lot on brand + published model name when the
// reference channel cannot, because the haute-horlogerie tier publishes names
// instead of reference numbers. Exact normalised equality already stops a
// declared name sweeping variants ("Day-Date II" ≠ "Day-Date"). What it cannot
// stop is a bare name that is itself a family: "Day-Date" spans refs 1803–2286
// and roughly $10k–$2M, so one card claiming it would be a near-miss wearing an
// identity's clothes. That mistake was made once already, when the first
// implementation inferred the model name from identity.name and swept a
// Rolex lot into the 1803 card. Two rules hold the line now:
//
//   a) no declared model name may be a known line name (committed list), and
//   b) two cards of the same brand may not claim the same model name, which
//      would make the channel double-assign one lot to two references.
//
// The list lives in scripts/model-name-family-guard.json with its reason.
const guard = JSON.parse(readFileSync(new URL('./model-name-family-guard.json', import.meta.url), 'utf8'));
const watchedLineNames = guard.family_names.length;
{
  const banned = new Set(guard.family_names.map((n) => n.toUpperCase().replace(/[^A-Z0-9]/g, '')));
  const norm = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const cardFiles = readdirSync(new URL('../data/cards', import.meta.url)).filter((f) => f.endsWith('.json'));

  // How many distinct cards does each brand hold under each collection name? A
  // collection that appears more than once is holding several different models,
  // so the collection NAME is a family and must never be claimed as a model name.
  // A collection with one card is that maker's single reference, and for a small
  // independent the collection genuinely is the model — AkriviA's AK-06 is both.
  const collectionWidth = new Map();
  for (const cf of cardFiles) {
    const card = JSON.parse(readFileSync(new URL('../data/cards/' + cf, import.meta.url), 'utf8'));
    const c = card.identity?.collection;
    if (typeof c !== 'string' || !c.trim()) continue;
    const k = `${card.identity.brand.toUpperCase()}|${norm(c)}`;
    collectionWidth.set(k, (collectionWidth.get(k) ?? 0) + 1);
  }

  const offenders = [];
  const claims = new Map(); // `${brand}|${model}` -> [card ids]
  for (const cf of cardFiles) {
    const card = JSON.parse(readFileSync(new URL('../data/cards/' + cf, import.meta.url), 'utf8'));
    const pmn = card.identity?.published_model_name;
    if (typeof pmn !== 'string' || !pmn.trim()) continue;
    const key = norm(pmn);
    if (banned.has(key)) {
      offenders.push(`  ${card.id} — published_model_name "${pmn}" is a LINE, not a model`);
      continue;
    }
    const collection = card.identity?.collection;
    if (typeof collection === 'string' && collection.trim() && norm(collection) === key) {
      const width = collectionWidth.get(`${card.identity.brand.toUpperCase()}|${key}`) ?? 1;
      if (width > 1) {
        offenders.push(`  ${card.id} — published_model_name "${pmn}" is its collection name, and ${width} cards sit under that collection, so it names a family of models, not one watch`);
      }
    }
    const claimKey = `${card.identity.brand.toUpperCase()}|${key}`;
    if (!claims.has(claimKey)) claims.set(claimKey, []);
    claims.get(claimKey).push(card.id);
  }
  const doubleClaimed = [...claims.entries()].filter(([, ids]) => ids.length > 1);
  for (const [, ids] of doubleClaimed) {
    offenders.push(`  ${ids.join(' + ')} — two cards of one brand claim the same published model name`);
  }
  if (offenders.length) {
    assert.fail(`published_model_name channel guard failed. A line name claimed as a model name would sweep a family of watches into one reference and call it an exact identity.\n${offenders.join('\n')}\nIf a name really is a specific model, remove it from scripts/model-name-family-guard.json and say why in that file's _why field.`);
  }
}
console.log(`✓ model-name channel declares no line names and no double claims (${watchedLineNames} line names watched)`);

// Sources guard: nothing published may cite a page known not to load, and a
// price held back for want of a source may not leak into the public record.
{
  const dead = new Set(JSON.parse(readFileSync(new URL('../data/shared/dead_links.json', import.meta.url), 'utf8')).urls);
  const cards = JSON.parse(readFileSync(new URL('../public/data.json', import.meta.url), 'utf8')).cards;
  const bad = cards.flatMap(c => [...c.retail.msrp_history, ...c.provenance_events, ...c.notable_sales, ...c.variant_sales]
    .map(e => e.source_url ?? e.url).filter(url => dead.has(url)).map(url => `  ${c.id}: ${url}`));
  assert.equal(bad.length, 0, `published facts cite dead pages:\n${bad.join('\n')}`);
  assert.ok(!cards.some(c => 'unsourced_prices' in c.retail || 'provenance_unsourced' in c), 'held-back records leaked into public data');
  console.log('✓ no published price, sale or history note cites a dead page');
}
