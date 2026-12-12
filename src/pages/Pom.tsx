// Pom.tsx — Uncle Pom's Collection. 14 watches attributed to General
// Prawit Wongsuwan by Voice TV (CSI LA compilation, 2018-01-01). Each
// watch gets a card with: image, name, brand, ref, price, the 4-axis
// tier chips, an editorial note, and a collecting tip.
//
// A 4-axis bar chart at the top of the page shows the collection as a
// whole — how many watches score STRONG / NEUTRAL / WEAK on each axis.
// Below the chart, the 14 watch cards run in a 2-col grid (1-col on
// phones) so the page uses the width instead of leaving half of it
// blank.
//
// The page never asks how the watches were paid for. It scores what is
// public, the same way the rest of the site does.

import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import HeroBanner from '../components/HeroBanner.tsx'
import { useDataset } from '../lib/dataset-context.ts'
import { useSaved } from '../lib/saved-store.ts'
import type { Card, ContextIndex } from '../lib/data.ts'
import { saleWindowLabel } from '../lib/format.ts'
import { POM_AGGREGATE, POM_BIO, POM_COLLECTION, POM_IDENTIFICATIONS, type PomAxisTier, type PomWatch } from '../lib/pom.ts'
import {
  NEUTRAL_ANNUAL_RATE,
  enteredNumber,
  hasSellerFee,
  netSaleOutcome,
  projectHoldingPeriods,
  projectNetHoldingPeriods,
  requiredReturnSnapshot,
  summarizeCollectionEstimates,
  type NetProjectionRow,
  type NetSaleOutcome,
} from '../lib/value-lab.ts'
import { getVenueScenarios } from '../lib/venues.ts'
import './pom.css'

function axisClass(t: PomAxisTier): string {
  switch (t) {
    case 'STRONG': return 'score-chip score-chip--strong'
    case 'NEUTRAL': return 'score-chip score-chip--neutral'
    case 'WEAK': return 'score-chip score-chip--weak'
    default: return 'score-chip score-chip--weak'
  }
}

function formatPrice(w: PomWatch): string {
  if (w.price_thb_range) {
    const [low, high] = w.price_thb_range
    return `${(low / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M – ${(high / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M THB`
  }
  if (w.price_thb_at_publication == null) return '—'
  return `${(w.price_thb_at_publication / 1_000_000).toFixed(2).replace(/\.?0+$/, '')}M THB`
}

function money(value: number, currency: 'THB' | 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Math.round(value))
}

function signedMoney(value: number, currency: 'THB' | 'USD'): string {
  return `${value >= 0 ? '+' : '−'}${money(Math.abs(value), currency)}`
}

function sellerFeeLabel(rule: { seller_fee_pct: number | null; seller_flat_fee_usd: number | null }): string {
  if (rule.seller_fee_pct != null) return `SELLER ${rule.seller_fee_pct}%`
  if (rule.seller_flat_fee_usd != null) return `SELLER ${money(rule.seller_flat_fee_usd, 'USD')}`
  return 'SELLER FEE NOT MODELED'
}

function ProjectionTable({ baseline, annualRate, currency }: {
  baseline: number
  annualRate: number
  currency: 'THB' | 'USD'
}) {
  return (
    <div className="pom-projection-wrap">
      <table className="pom-projection-table" aria-label={`Compound value scenario at ${annualRate}% annually`}>
        <thead>
          <tr><th>Hold</th><th>Modeled value</th><th>Change from start</th></tr>
        </thead>
        <tbody>
          {projectHoldingPeriods(baseline, annualRate).map(({ years, value: projected, change }) => {
            return (
              <tr key={years}>
                <th scope="row">{years} {years === 1 ? 'year' : 'years'}</th>
                <td>{money(projected, currency)}</td>
                <td className={projected >= baseline ? 'pom-gain' : 'pom-loss'}>{signedMoney(change, currency)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function ScenarioCurve({ baseline, costBasis, rows, today }: {
  baseline: number
  costBasis: number
  rows: NetProjectionRow[]
  today: NetSaleOutcome
}) {
  const points = [
    { years: 0, gross: Math.round(baseline), net: today.net_proceeds, netChange: today.net_change },
    ...rows.map((row) => ({ years: row.years, gross: row.value, net: row.net_proceeds, netChange: row.net_change })),
  ]
  const values = points.flatMap((point) => [point.gross, point.net]).concat(costBasis)
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const spread = Math.max(1, rawMax - rawMin)
  const domainMin = rawMin - spread * 0.12
  const domainMax = rawMax + spread * 0.12
  const chartWidth = 640
  const chartHeight = 250
  const left = 110
  const right = 595
  const top = 26
  const bottom = 205
  const x = (years: number) => left + (years / 20) * (right - left)
  const y = (value: number) => top + ((domainMax - value) / (domainMax - domainMin)) * (bottom - top)
  const ticks = spread < 4 ? [rawMin] : [rawMin, (rawMin + rawMax) / 2, rawMax]
  const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumSignificantDigits: 3 })
  const compactTicks = ticks.map(value => compact.format(value))
  const useCompactTicks = new Set(compactTicks).size === ticks.length
  const line = (key: 'gross' | 'net') => points.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${x(point.years).toFixed(2)} ${y(point[key]).toFixed(2)}`).join(' ')
  const milestones = points.filter((point) => [0, 3, 10, 20].includes(point.years))
  const last = points.at(-1)!

  return (
    <div className="pom-scenario-chart" role="img" aria-label={`Owner scenario from a starting value of ${money(baseline, 'USD')} to ${money(last.gross, 'USD')} gross and ${money(last.net, 'USD')} net after 20 years, compared with a ${money(costBasis, 'USD')} cost basis.`}>
      <div className="pom-scenario-head">
        <span className="mono">OWNER SCENARIO · ASSUMPTIONS</span>
        <strong>{money(last.net, 'USD')} NET AT 20Y</strong>
        <small className={last.netChange >= 0 ? 'pom-gain' : 'pom-loss'}>{signedMoney(last.netChange, 'USD')} VS COST BASIS</small>
      </div>
      <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} aria-hidden="true">
        {ticks.map((value, index) => (
          <g key={value}>
            <line className="pom-scenario-grid" x1={left} x2={right} y1={y(value)} y2={y(value)} />
            <text className="pom-scenario-axis" x={left - 8} y={y(value)} textAnchor="end" dominantBaseline="middle">
              {useCompactTicks ? compactTicks[index] : Math.round(value).toLocaleString('en-US')}
            </text>
          </g>
        ))}
        {[0, 3, 10, 20].map((years) => (
          <g key={years}>
            <line className="pom-scenario-grid" x1={x(years)} x2={x(years)} y1={top} y2={bottom} />
            <text className="pom-scenario-axis" x={x(years)} y={chartHeight - 12} textAnchor="middle">{years}y</text>
          </g>
        ))}
        <path className="pom-scenario-gross" d={line('gross')} />
        <path className="pom-scenario-net" d={line('net')} />
        <line className="pom-scenario-cost" x1={left} x2={right} y1={y(costBasis)} y2={y(costBasis)} />
        {milestones.flatMap((point) => ([
          <circle key={`gross-${point.years}`} className="pom-scenario-point pom-scenario-point--gross" r="6"
            style={{ transform: `translate(${x(point.years)}px, ${y(point.gross)}px)` }} />,
          <circle key={`net-${point.years}`} className="pom-scenario-point pom-scenario-point--net" r="6"
            style={{ transform: `translate(${x(point.years)}px, ${y(point.net)}px)` }} />,
        ]))}
      </svg>
      <div className="pom-scenario-milestones">
        {milestones.map((point) => (
          <span key={point.years}>
            <small className="mono">{point.years === 0 ? 'AT START · NET' : `${point.years}Y NET`}</small>
            <strong>{money(point.net, 'USD')}</strong>
          </span>
        ))}
      </div>
      <div className="pom-scenario-legend mono">
        <span><i className="pom-scenario-swatch pom-scenario-swatch--gross" />GROSS · STARTING VALUE COMPOUNDED</span>
        <span><i className="pom-scenario-swatch pom-scenario-swatch--net" />NET · AFTER SELLER FEE + YOUR COSTS</span>
        <span><i className="pom-scenario-swatch pom-scenario-swatch--cost" />COST BASIS</span>
        <span>USD · AXIS LABELS ROUNDED · SELECTED NET VALUES ABOVE</span>
      </div>
    </div>
  )
}

function NetProjectionTable({ baseline, costBasis, annualRate, annualOwnershipCost, fee }: {
  baseline: number
  costBasis: number
  annualRate: number
  annualOwnershipCost: number
  fee: { seller_fee_pct: number | null; seller_flat_fee_usd: number | null }
}) {
  const rows = projectNetHoldingPeriods(baseline, costBasis, annualRate, annualOwnershipCost, fee)
  const today = netSaleOutcome(baseline, costBasis, 0, fee)
  const alreadyAboveCost = today.net_change >= 0
  const firstNetPositive = rows.find((row) => row.net_change >= 0)
  const longestHorizon = rows.at(-1)!
  return (
    <>
      <div className="pom-net-read" data-positive={alreadyAboveCost || Boolean(firstNetPositive)}>
        <span className="mono">MODEL READ · ASSUMPTIONS, NOT A FORECAST</span>
        <strong>{alreadyAboveCost
          ? 'Above net cost basis at the starting value'
          : firstNetPositive
          ? `Net break-even appears by year ${firstNetPositive.years}`
          : `Still below net break-even after ${longestHorizon.years} years`}</strong>
        <p>At the starting value after the selected seller fee: {signedMoney(today.net_change, 'USD')} vs cost basis, before tax and past ownership costs. Future model: {annualRate.toFixed(1)}% gross annual growth · {money(annualOwnershipCost, 'USD')}/year ownership reserve.</p>
      </div>
      <ScenarioCurve baseline={baseline} costBasis={costBasis} rows={rows} today={today} />
      <details className="pom-net-breakdown">
        <summary>Full breakdown · all five holding periods</summary>
        <div className="pom-projection-wrap" tabIndex={0} role="region" aria-label="Scrollable net sale breakdown">
        <table className="pom-projection-table pom-net-table" aria-label="Net sale outcome after modeled seller fees and ownership costs">
        <thead>
          <tr>
            <th>Hold</th>
            <th>Gross scenario</th>
            <th>Exit fee</th>
            <th>Ownership costs</th>
            <th>Net sale outcome</th>
            <th>Net vs cost basis</th>
            <th>Annual change at break-even</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.years}>
              <th scope="row">{row.years} {row.years === 1 ? 'year' : 'years'}</th>
              <td>{money(row.value, 'USD')}</td>
              <td>−{money(row.exit_fee, 'USD')}</td>
              <td>−{money(row.ownership_cost, 'USD')}</td>
              <td><strong>{money(row.net_proceeds, 'USD')}</strong></td>
              <td className={row.net_change >= 0 ? 'pom-gain' : 'pom-loss'}>{signedMoney(row.net_change, 'USD')}</td>
              <td>{Number.isFinite(row.break_even_annual_rate) ? `${row.break_even_annual_rate.toFixed(1)}% / yr` : '—'}</td>
            </tr>
          ))}
        </tbody>
        </table>
        </div>
      </details>
    </>
  )
}

function DecisionSheet({ baseline, basisLabel, costBasis, annualRate, annualOwnershipCost, fee }: {
  baseline: number
  basisLabel: string
  costBasis: number
  annualRate: number
  annualOwnershipCost: number
  fee: { seller_fee_pct: number | null; seller_flat_fee_usd: number | null }
}) {
  const [years, setYears] = useState(3)
  const [targetReturn, setTargetReturn] = useState('5')
  const enteredTarget = enteredNumber(targetReturn, -20, 50)
  const targetAnnualReturn = enteredTarget ?? 0
  const required = requiredReturnSnapshot(
    baseline,
    costBasis,
    years,
    targetAnnualReturn,
    annualOwnershipCost,
    fee,
  )
  const today = netSaleOutcome(baseline, costBasis, 0, fee)
  const scenario = projectNetHoldingPeriods(
    baseline,
    costBasis,
    annualRate,
    annualOwnershipCost,
    fee,
    [years],
  )[0]
  const clearsTarget = scenario.net_proceeds >= required.target_net_value
  const rateGap = required.target_annual_rate - annualRate

  return (
    <section className="pom-decision" id="pom-decision" tabIndex={-1} aria-labelledby="pom-decision-title">
      <div className="pom-decision-head">
        <div>
          <span className="mono">DECISION SHEET · REVERSE THE QUESTION</span>
          <h4 id="pom-decision-title">What must this watch do?</h4>
        </div>
        <p>Set a holding period and a yearly return on what you paid, after the exit fee and ownership reserve. This is a threshold, not a prediction.</p>
      </div>
      <div className="pom-decision-controls">
        <label>
          <span>Decision horizon</span>
          <select value={years} onChange={(event) => setYears(Number(event.target.value))}>
            {[1, 2, 3, 10, 20].map((period) => <option value={period} key={period}>{period} {period === 1 ? 'year' : 'years'}</option>)}
          </select>
        </label>
        <label>
          <span>Annual net target (%)</span>
          <input type="number" min="-20" max="50" step="0.5" inputMode="decimal" value={targetReturn}
            onChange={(event) => setTargetReturn(event.target.value)} />
        </label>
      </div>
      {enteredTarget == null ? <p>Enter a target between −20% and 50%.</p> : <div className="pom-decision-read" data-clears={clearsTarget}>
        <span className="mono">YOUR {annualRate.toFixed(1)}% GROSS SCENARIO</span>
        <strong>{money(scenario.net_proceeds, 'USD')} net in year {years}</strong>
        <p>{signedMoney(scenario.net_change, 'USD')} against the scenario cost basis.{' '}
          {clearsTarget
            ? `Clears your ${targetAnnualReturn.toFixed(1)}% annual net target.`
            : `To reach your ${targetAnnualReturn.toFixed(1)}% target, this scenario needs ${Math.max(0, rateGap).toFixed(1)} points more annual growth or lower costs.`}</p>
      </div>}
      <div className="pom-decision-grid">
        <div>
          <span className="mono">SELL AT STARTING VALUE</span>
          <strong>{money(today.net_proceeds, 'USD')}</strong>
          <small>{signedMoney(today.net_change, 'USD')} VS SCENARIO COST BASIS · MODELED FEE</small>
        </div>
        <div>
          <span className="mono">BREAK-EVEN IN {years}Y</span>
          <strong>{money(required.break_even_gross_value, 'USD')}</strong>
          <small>{Number.isFinite(required.break_even_annual_rate) ? `${required.break_even_annual_rate.toFixed(1)}% MARKET CAGR REQUIRED` : 'RATE CANNOT BE COMPUTED'}</small>
        </div>
        <div>
          <span className="mono">YOUR NET TARGET IN {years}Y</span>
          <strong>{enteredTarget == null ? '—' : money(required.target_net_value, 'USD')}</strong>
          <small>{enteredTarget == null ? 'NO VALID TARGET' : `${targetAnnualReturn.toFixed(1)}%/YR ON ${money(costBasis, 'USD')} · USER TARGET`}</small>
        </div>
        <div>
          <span className="mono">SALE PRICE NEEDED</span>
          <strong>{enteredTarget == null ? '—' : money(required.target_gross_value, 'USD')}</strong>
          <small>{enteredTarget != null && Number.isFinite(required.target_annual_rate) ? `${required.target_annual_rate.toFixed(1)}% ANNUAL GROWTH REQUIRED` : 'RATE CANNOT BE COMPUTED'}</small>
        </div>
      </div>
      <div className="pom-decision-foot mono">
        <p>Starting value: {money(baseline, 'USD')} · {basisLabel}. Excludes tax, inflation, purchase fees and condition changes.</p>
        <a href="#pom-exit-costs">Exit costs and fee source ↑</a>
      </div>
    </section>
  )
}

function RateControl({ value, onChange, context, id }: {
  value: number
  onChange: (value: number) => void
  context: ContextIndex
  id: string
}) {
  const source = context.sources.find((item) => item.url)
  return (
    <div className="pom-rate-control">
      <div className="pom-rate-label">
        <label htmlFor={id}>Annual growth assumption</label>
        <output htmlFor={id}>{value.toFixed(1)}%</output>
      </div>
      <input id={id} type="range" min="-10" max="20" step="0.5" value={value}
        onChange={(event) => onChange(Number(event.target.value))} />
      <div className="pom-rate-presets" aria-label="Growth assumption presets">
        {[0, 5, 10].map((rate) => (
          <button type="button" key={rate} aria-pressed={value === rate} onClick={() => onChange(rate)}>{rate}%</button>
        ))}
      </div>
      <p>
        You control this assumption. For context only, {context.label} was{' '}
        <strong>+{context.low_pct}–{context.high_pct}%</strong> over {context.window} as of July 2026.
        {source?.url && <> <a href={source.url} target="_blank" rel="noreferrer">Source ↗</a></>}
        {' '}A trailing index is not a forecast for this reference.
      </p>
    </div>
  )
}

function investmentRead(card: Card): { label: string; body: string; tone: string } {
  if (card.computed.estimate.value == null) {
    return {
      label: 'NOT YET GRADEABLE',
      body: 'There is no publishable market estimate. A user-entered baseline can run the arithmetic, but it cannot turn missing sales into investment evidence.',
      tone: 'unknown',
    }
  }
  if (card.computed.estimate.stale) return {
    label: 'HISTORICAL EVIDENCE ONLY',
    body: 'The sales on record can anchor an illustration, but they do not establish what this watch would sell for today.',
    tone: 'neutral',
  }
  const realChange = card.computed.change_1y.real_pct
  if (realChange == null) {
    return {
      label: 'PRICEABLE, NOT FORECASTABLE',
      body: `The system can price this reference from ${card.computed.estimate.n} comparable sales, but it cannot establish a one-year real trend. Treat the projection as a scenario, not a verdict.`,
      tone: 'neutral',
    }
  }
  if (realChange > 0 && ['High', 'Medium'].includes(card.computed.resellability.tier)) {
    return {
      label: 'EVIDENCE LEANS POSITIVE',
      body: `The measured one-year real change is +${realChange}% and resellability is ${card.computed.resellability.tier.toLowerCase()}. That supports further research; it does not guarantee the next year.`,
      tone: 'positive',
    }
  }
  if (realChange > 0) {
    return {
      label: 'GAIN, THIN EXIT',
      body: `The measured one-year real change is +${realChange}%, but resellability is ${card.computed.resellability.tier.toLowerCase()}. A paper gain matters less if the watch is difficult to sell.`,
      tone: 'neutral',
    }
  }
  return {
    label: 'EVIDENCE LEANS CAUTIOUS',
    body: `The measured one-year real change is ${realChange}% and resellability is ${card.computed.resellability.tier.toLowerCase()}. On current evidence, this is a watch to love before treating it as an investment.`,
    tone: 'cautious',
  }
}

function ValueLab() {
  const data = useDataset()
  const saved = useSaved()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState<'collection' | 'saved' | 'watch'>('collection')
  const [annualRate, setAnnualRate] = useState(NEUTRAL_ANNUAL_RATE)
  const [pomBaseline, setPomBaseline] = useState('')
  const [useArticleAnchor, setUseArticleAnchor] = useState(false)
  const [savedInput, setSavedInput] = useState({ key: '', value: '' })
  const [acceptedSavedKey, setAcceptedSavedKey] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState('rolex-116500ln')
  const [watchSearch, setWatchSearch] = useState('')
  const [watchScope, setWatchScope] = useState<'all' | 'anchored' | 'ready'>('all')
  const [manualWatchValue, setManualWatchValue] = useState('')
  const [historicalWatchId, setHistoricalWatchId] = useState<string | null>(null)
  const [purchaseCostBasis, setPurchaseCostBasis] = useState('')
  const [exitVenueId, setExitVenueId] = useState('')
  const [assumedFee, setAssumedFee] = useState('')
  const [unlistedName, setUnlistedName] = useState('')
  const [annualOwnershipCost, setAnnualOwnershipCost] = useState('')

  const requestedWatchId = searchParams.get('watch')
  const savedMode = searchParams.get('mode') === 'saved'
  const unlisted = requestedWatchId === 'unlisted'
  useEffect(() => {
    if (!data) return
    if (!requestedWatchId) {
      setTab(savedMode ? 'saved' : 'collection')
      if (savedMode && window.location.hash === '#value-lab') {
        const frame = requestAnimationFrame(() => document.getElementById('value-lab')?.scrollIntoView())
        return () => cancelAnimationFrame(frame)
      }
      return
    }
    if (data.cards.some((card) => card.id === requestedWatchId)) {
      setSelectedId(requestedWatchId)
      setManualWatchValue('')
      setPurchaseCostBasis('')
    }
    setTab('watch')
    const frame = window.requestAnimationFrame(() => {
      if (window.location.hash === '#value-lab') document.getElementById('value-lab')?.scrollIntoView()
    })
    return () => window.cancelAnimationFrame(frame)
  }, [data, requestedWatchId, savedMode])

  if (!data) return null

  const byId = new Map(data.cards.map((card) => [card.id, card]))
  const pomSummary = summarizeCollectionEstimates(POM_IDENTIFICATIONS.map(row => ({
    id: String(row.position),
    estimate: row.exactDossierId ? byId.get(row.exactDossierId)?.computed.estimate : null,
  })).map(({ id, estimate }) => ({ id, estimate: estimate?.as_of && !estimate.stale ? estimate.value : null })))
  const estimateReady = data.cards.filter((card) => card.computed.estimate.value != null).length
  const priceAnchor = (card: Card) => card.computed.estimate.value
    ?? card.retail.current_msrp_usd
    ?? card.retail.msrp_history.at(-1)?.price_usd
    ?? null
  const aboveThousand = data.cards.filter((card) => (priceAnchor(card) ?? 0) > 1_000).length
  const withoutPriceAnchor = data.cards.filter((card) => priceAnchor(card) == null).length
  const sortedCards = [...data.cards].sort((a, b) =>
    `${a.identity.brand} ${a.identity.reference}`.localeCompare(`${b.identity.brand} ${b.identity.reference}`))
  const selectedCard = byId.get(selectedId) ?? sortedCards[0]
  const normalizedWatchSearch = watchSearch.trim().toLocaleLowerCase()
  const scopedCards = sortedCards.filter((card) => watchScope === 'all'
    || (watchScope === 'anchored' && (priceAnchor(card) ?? 0) > 1_000)
    || (watchScope === 'ready' && card.computed.estimate.value != null))
  const visibleCards = scopedCards.filter((card) => !normalizedWatchSearch || [
    card.identity.brand,
    card.identity.reference,
    card.identity.name,
    card.identity.nickname ?? '',
    card.identity.collection ?? '',
  ].join(' ').toLocaleLowerCase().includes(normalizedWatchSearch))
  const visibleSelection = visibleCards.some((card) => card.id === selectedCard.id) ? selectedCard.id : ''
  const invalidRequestedWatch = requestedWatchId != null && !unlisted && !byId.has(requestedWatchId)
  const savedCards = saved.ids
    .map((id) => byId.get(id))
    .filter((card): card is Card => Boolean(card))
  const savedSummary = summarizeCollectionEstimates(saved.ids.map((id) => ({
    id,
    estimate: byId.get(id)?.computed.estimate.value,
  })))
  const missingSavedLabels = savedSummary.missing_ids.map(id => {
    const card = byId.get(id)
    return card ? `${card.identity.brand} ${card.identity.reference}` : `${id} (not in this build)`
  })
  const pricedSavedCards = savedCards.filter((card) => card.computed.estimate.value != null)
  const savedEstimateDates = pricedSavedCards
    .map((card) => card.computed.estimate.as_of)
    .filter((date): date is string => Boolean(date))
    .sort()
  const savedEstimateDateRange = savedEstimateDates.length === 0
    ? null
    : savedEstimateDates[0] === savedEstimateDates.at(-1)
      ? savedEstimateDates[0]
      : `${savedEstimateDates[0]}–${savedEstimateDates.at(-1)}`
  const savedConfidenceTiers = [...new Set(pricedSavedCards
    .map((card) => card.computed.confidence.tier)
    .filter((tier): tier is string => Boolean(tier)))].sort().join('/')
  const savedCompCount = pricedSavedCards.reduce((sum, card) => sum + card.computed.estimate.n, 0)
  const savedMaxWindowMonths = Math.max(0, ...pricedSavedCards
    .map((card) => card.computed.estimate.window_months ?? 0))
  const savedKey = JSON.stringify([data.built, [...saved.ids].sort()])
  const savedBaseline = savedInput.key === savedKey ? savedInput.value : ''
  const enteredSavedBaseline = Number(savedBaseline)
  const hasSavedInput = Number.isFinite(enteredSavedBaseline) && enteredSavedBaseline > 0
  const historicalSavedCount = pricedSavedCards.filter(card => card.computed.estimate.stale || !card.computed.estimate.as_of).length
  const savedNeedsConsent = historicalSavedCount > 0
  const usingSavedHistorical = !hasSavedInput && savedNeedsConsent && acceptedSavedKey === savedKey
  const savedScenarioBaseline = hasSavedInput
    ? enteredSavedBaseline
    : savedNeedsConsent && !usingSavedHistorical ? null : savedSummary.evidence_total
  const estimate = selectedCard.computed.estimate
  const enteredWatchValue = enteredNumber(manualWatchValue, 1, 1e9)
  const hasManualValue = enteredWatchValue != null
  const historicalAllowed = historicalWatchId === selectedCard.id
  const usingHistorical = !unlisted && !hasManualValue && Boolean(estimate.stale) && historicalAllowed
  const watchBaseline = enteredWatchValue ?? (unlisted || manualWatchValue !== '' || (estimate.stale && !historicalAllowed) ? null : estimate.value)
  const enteredCostBasis = enteredNumber(purchaseCostBasis, 1, 1e9)
  const watchCostBasis = purchaseCostBasis === '' ? watchBaseline : enteredCostBasis
  const basketBaseline = enteredNumber(pomBaseline, 1, 1e12)
    ?? (useArticleAnchor && pomBaseline === '' ? POM_AGGREGATE.article_value_mid_thb : null)
  const overallIndex = data.market_context.indices.find((item) => item.id === 'watchcharts_overall')!
  const watchIndex = data.market_context.indices.find((item) =>
    item.id === (selectedCard.identity.brand === 'Rolex' ? 'rolex_index'
      : selectedCard.identity.brand === 'Patek Philippe' ? 'patek_index' : 'watchcharts_overall')) ?? overallIndex
  const read = investmentRead(selectedCard)
  const verifiedExitScenarios = unlisted ? [] : getVenueScenarios(selectedCard).filter((scenario) => hasSellerFee(scenario.fee_rule))
  const selectedExitScenario = verifiedExitScenarios.find((scenario) => scenario.venue.id === exitVenueId)
  const userFeeRate = enteredNumber(assumedFee, 0, 99)
  const exitFee = exitVenueId === 'owner' && userFeeRate != null
    ? { seller_fee_pct: userFeeRate, seller_flat_fee_usd: 0 } : selectedExitScenario?.fee_rule
  const ownershipCost = enteredNumber(annualOwnershipCost, 0, 1e9)

  const setWatchQuery = (watchId: string | null, mode?: 'saved') => {
    const next = new URLSearchParams(searchParams)
    if (watchId) next.set('watch', watchId)
    else next.delete('watch')
    if (mode) next.set('mode', mode)
    else next.delete('mode')
    if (next.toString() !== searchParams.toString()) setSearchParams(next, { preventScrollReset: true })
  }

  const openMode = (mode: 'collection' | 'saved' | 'watch') => {
    setTab(mode)
    setWatchQuery(mode === 'watch' ? requestedWatchId ?? selectedCard.id : null, mode === 'saved' ? 'saved' : undefined)
  }

  const chooseWatch = (watchId: string) => {
    setSelectedId(watchId)
    setHistoricalWatchId(null)
    setManualWatchValue('')
    setPurchaseCostBasis('')
    setExitVenueId('')
    setTab('watch')
    setWatchQuery(watchId)
  }

  return (
    <section className="pom-lab" id="value-lab" aria-labelledby="pom-lab-title">
      <div className="pom-lab-head">
        <div>
          <p className="eyebrow">THE VALUE LAB · THE MATHEMATICS IN PUBLIC</p>
          <h2 id="pom-lab-title">What might time do to the value?</h2>
        </div>
        <p>
          Pick a starting value and an annual assumption. The lab compounds it across five holding
          periods. It never promotes an assumption into an appraisal.
        </p>
      </div>

      <div className="pom-lab-tabs" role="tablist" aria-label="Value lab mode">
        <button type="button" role="tab" aria-selected={tab === 'collection'} aria-controls="pom-collection-panel"
          onClick={() => openMode('collection')}>UNCLE POM'S 14</button>
        <button type="button" role="tab" aria-selected={tab === 'saved'} aria-controls="pom-saved-panel"
          onClick={() => openMode('saved')}>MY SAVED · {saved.ids.length}</button>
        <button type="button" role="tab" aria-selected={tab === 'watch'} aria-controls="pom-watch-panel"
          onClick={() => openMode('watch')}>TRY YOUR WATCH · {data.count}</button>
      </div>

      {tab === 'collection' ? (
        <div className="pom-lab-panel" id="pom-collection-panel" role="tabpanel">
          <div className="pom-value-status">
            <div>
              <span className="mono">KNOWN 2018 ARTICLE ANCHOR</span>
              <strong>{money(POM_AGGREGATE.article_value_low_thb, 'THB')}–{money(POM_AGGREGATE.article_value_high_thb, 'THB')}</strong>
              <p>All 14 article-stated prices, with reported ranges preserved.</p>
            </div>
            <div className="pom-value-refusal">
              <span className="mono">CURRENT EVIDENCE · BUILD {data.built}</span>
              <strong>{pomSummary.priced_count}/{pomSummary.count} priced</strong>
              <p>{pomSummary.priced_count ? `Known subtotal: ${money(pomSummary.known_subtotal, 'USD')}.` : 'No priced subtotal.'}{' '}
                {pomSummary.evidence_total == null ? 'No current total: the basket lacks qualifying exact-reference evidence.' : 'Complete sum of compatible dossier estimates, not an appraisal.'}{' '}
                <a href="#ledger">Inspect the 14 identifications ↓</a></p>
            </div>
          </div>

          <div className="pom-lab-controls">
            <label className="pom-baseline-field">
              <span>Scenario starting value · THB</span>
              <input id="pom-collection-start" type="number" min="1" step="100000" inputMode="numeric" value={pomBaseline}
                onChange={(event) => setPomBaseline(event.target.value)} />
              <small>Enter a value you want to model. It does not change the evidence above.</small>
            </label>
            {basketBaseline != null && <RateControl id="pom-collection-rate" value={annualRate} onChange={setAnnualRate} context={overallIndex} />}
          </div>

          <button type="button" className="btn secondary pom-history-toggle" aria-pressed={useArticleAnchor}
            onClick={() => { setPomBaseline(''); setUseArticleAnchor(!useArticleAnchor) }}>
            {useArticleAnchor ? 'Stop using the 2018 midpoint' : 'Illustrate with the 2018 midpoint'}
          </button>
          {basketBaseline != null && <>
            <p className="pom-formula mono">
              {pomBaseline ? 'USER-ENTERED START' : '2018 ARTICLE MIDPOINT · NOT A CURRENT VALUATION'} · {money(basketBaseline, 'THB')} × (1 + {(annualRate / 100).toFixed(3)})<sup>t</sup>
            </p>
            <ProjectionTable baseline={basketBaseline} annualRate={annualRate} currency="THB" />
          </>}
        </div>
      ) : tab === 'saved' ? (
        <div className="pom-lab-panel" id="pom-saved-panel" role="tabpanel">
          {saved.ids.length === 0 ? (
            <div className="pom-saved-empty">
              <span className="mono">YOUR COLLECTION IS EMPTY</span>
              <h3>Save a few watches. Bring them back here.</h3>
              <p>Open a dossier and tap SAVE. Your set stays in this browser; the value lab reads it without an account.</p>
              <Link to="/register">CHOOSE FROM THE REGISTER →</Link>
            </div>
          ) : (
            <>
              <div className="pom-value-status">
                <div>
                  <span className="mono">PUBLISHABLE ESTIMATE COVERAGE</span>
                  <strong>{savedSummary.priced_count}/{savedSummary.count}</strong>
                  <p>Each priced watch clears the same three-comparable-sales gate as its dossier.</p>
                </div>
                <div className="pom-value-refusal">
                  <span className="mono">{!savedSummary.complete ? 'NO COLLECTION SUM' : savedNeedsConsent ? 'SUM INCLUDES HISTORICAL ESTIMATES' : 'SUM OF DOSSIER ESTIMATES'}</span>
                  <strong>{savedSummary.evidence_total != null ? money(savedSummary.evidence_total, 'USD') : '—'}</strong>
                  <p>{savedSummary.complete
                    ? `${historicalSavedCount ? `${historicalSavedCount} historical or undated. ` : ''}The sum is not an appraisal of your watches.`
                    : `${savedSummary.missing_ids.length} missing estimates. Priced subset: ${money(savedSummary.known_subtotal, 'USD')}; not a collection total.`}</p>
                  <small className="pom-value-source mono">{savedSummary.priced_count > 0
                    ? `SOURCE: DOSSIER ESTIMATORS · ${savedCompCount} COMPS · LONGEST WINDOW: ${saleWindowLabel(savedMaxWindowMonths).toUpperCase()} · CONFIDENCE ${savedConfidenceTiers || 'UNKNOWN'} · COMPONENTS AS OF ${savedEstimateDateRange ?? 'UNKNOWN'}`
                    : 'SOURCE: NO SAVED REFERENCE CLEARS THE ESTIMATE GATE'}</small>
                </div>
              </div>


              {missingSavedLabels.length > 0 && (
                <p className="pom-saved-gap mono">
                  MISSING ESTIMATE: {missingSavedLabels.join(' · ')}
                </p>
              )}

              <div className="pom-lab-controls">
                <div className="pom-baseline-field pom-saved-basis">
                  <label>
                  <span>Your collection starting value · USD</span>
                  <input id="pom-saved-start" type="number" min="1" step="100" inputMode="numeric" value={savedBaseline}
                    placeholder="Enter your total"
                    onChange={(event) => setSavedInput({ key: savedKey, value: event.target.value })} />
                  <small>{hasSavedInput
                    ? 'Using your number. The system cannot verify a user-entered appraisal.'
                    : savedSummary.evidence_total == null
                      ? 'No total is inferred from a partial subset.'
                      : savedNeedsConsent ? 'Historical figures are off unless you choose them.' : 'Using the sum of the dossier estimates.'}</small>
                  </label>
                  {savedSummary.evidence_total != null && savedNeedsConsent && !hasSavedInput && (
                    <button type="button" className="btn secondary pom-history-toggle" aria-pressed={usingSavedHistorical}
                      onClick={() => setAcceptedSavedKey(usingSavedHistorical ? null : savedKey)}>
                      {usingSavedHistorical ? 'Stop using historical sum' : 'Use historical sum for illustration'}
                    </button>
                  )}
                </div>
                <RateControl id="pom-saved-rate" value={annualRate} onChange={setAnnualRate} context={overallIndex} />
              </div>

              {savedScenarioBaseline != null && savedScenarioBaseline > 0 ? (
                <>
                  <ProjectionTable baseline={savedScenarioBaseline} annualRate={annualRate} currency="USD" />
                  <p className="pom-formula mono">
                    {usingSavedHistorical ? `HISTORICAL START · COMPONENTS AS OF ${savedEstimateDateRange ?? 'UNKNOWN'}` : hasSavedInput ? 'USER-ENTERED START' : 'DOSSIER ESTIMATE SUM'} · {money(savedScenarioBaseline, 'USD')} × (1 + {(annualRate / 100).toFixed(3)})<sup>t</sup> · OWNERSHIP COSTS, TAX, CONDITION AND FEES EXCLUDED
                  </p>
                </>
              ) : (
                <p className="pom-projection-refusal">{savedSummary.complete && savedNeedsConsent
                  ? 'Enter your total or explicitly choose the historical sum.'
                  : 'Enter your total to run the scenario. A priced subset cannot stand in for the collection.'}</p>
              )}

              <div className="pom-saved-list" aria-label="Saved collection valuation coverage">
                <div className="pom-saved-list-head mono">
                  <span>YOUR SAVED REFERENCES</span>
                  <Link to="/saved">OPEN MY SAVED →</Link>
                </div>
                {savedCards.map((card) => (
                  <Link key={card.id} to={`/w/${card.id}`} className="pom-saved-row">
                    <span>
                      <strong>{card.identity.name}</strong>
                      <small className="mono">{card.identity.brand.toUpperCase()} · {card.identity.reference}</small>
                    </span>
                    <span className="pom-saved-value mono">
                      <strong>{card.computed.estimate.value != null
                        ? money(card.computed.estimate.value, 'USD')
                        : 'NEEDS 3 COMPS'}</strong>
                      <small>{card.computed.estimate.value != null
                        ? `${card.computed.estimate.stale ? 'HISTORICAL · ' : ''}${card.computed.estimate.n} SALES · ${saleWindowLabel(card.computed.estimate.window_months).toUpperCase()} · TIER ${card.computed.confidence.tier ?? '—'} · AS OF ${card.computed.estimate.as_of ?? '—'}`
                        : 'ESTIMATE GATE CLOSED'}</small>
                    </span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="pom-lab-panel" id="pom-watch-panel" role="tabpanel">
          <div className="pom-watch-picker">
            <label htmlFor="pom-watch-select">Pick a reference in the register</label>
            <div className="pom-watch-search">
              <input type="search" aria-label="Search watch references" value={watchSearch}
                placeholder="Search"
                onChange={(event) => setWatchSearch(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Escape' && watchSearch) { event.preventDefault(); setWatchSearch('') } }} />
              {watchSearch && <button type="button" onClick={() => setWatchSearch('')} aria-label="Clear watch search">CLEAR</button>}
            </div>
            <div className="pom-watch-scopes" role="group" aria-label="Reference evidence filter">
              <button type="button" aria-pressed={watchScope === 'all'} onClick={() => setWatchScope('all')}>ALL · {data.count}</button>
              <button type="button" aria-pressed={watchScope === 'anchored'} onClick={() => setWatchScope('anchored')}>OVER $1K · {aboveThousand}</button>
              <button type="button" aria-pressed={watchScope === 'ready'} onClick={() => setWatchScope('ready')}>ESTIMATE READY · {estimateReady}</button>
            </div>
            <p className="pom-watch-result mono" role="status" aria-live="polite">
              {visibleCards.length} OF {data.count} SHOWN
              {watchScope === 'anchored' ? ' · OVER $1K' : watchScope === 'ready' ? ' · ESTIMATE READY' : ''}
              {normalizedWatchSearch ? ` · MATCHING “${watchSearch.trim()}”` : ''} · BUILD {data.built}
            </p>
            <select id="pom-watch-select" value={unlisted ? 'unlisted' : visibleSelection}
              onChange={(event) => chooseWatch(event.target.value)}>
              {visibleSelection === '' && (
                <option value="" disabled>{visibleCards.length === 0 ? 'No references match' : `Choose from ${visibleCards.length} matching references`}</option>
              )}
              {visibleCards.map((card) => (
                <option value={card.id} key={card.id}>
                  {card.identity.brand} · {card.identity.reference} · {card.identity.name}{card.computed.estimate.value != null
                    ? ' · ESTIMATE READY'
                    : (priceAnchor(card) ?? 0) > 1_000 ? ' · PRICE ANCHOR' : ''}
                </option>
              ))}
              <option value="unlisted">My watch isn’t listed</option>
            </select>
            {visibleCards.length === 0 && normalizedWatchSearch && (
              <p className="pom-watch-empty mono" role="status">
                NO REFERENCE MATCHES “{watchSearch.trim()}”. CLEAR THE SEARCH, WIDEN THE SCOPE, OR PICK “MY WATCH ISN’T LISTED”.
              </p>
            )}
            {invalidRequestedWatch && (
              <p className="pom-deep-link-note mono" role="status">
                “{requestedWatchId}” IS NOT IN THIS BUILD · SHOWING {selectedCard.identity.brand.toUpperCase()} {selectedCard.identity.reference}
              </p>
            )}
            <p className="mono">REGISTER COVERAGE · {aboveThousand}/{data.count} WITH A RETAIL OR SALE-BASED ANCHOR ABOVE $1,000 · {withoutPriceAnchor} WITHOUT AN ANCHOR</p>
          </div>

          {unlisted ? (
            <div className="pom-watch-evidence pom-unlisted">
              <label className="pom-baseline-field">
                <span>Describe your watch (optional)</span>
                <input value={unlistedName} onChange={event => setUnlistedName(event.target.value)} maxLength={120}
                  placeholder="Brand and reference, if known" />
              </label>
              <p>Private to this page session. No dossier evidence is used. Do not enter a serial number.</p>
            </div>
          ) : <div className="pom-watch-evidence">
            <div className="pom-watch-title">
              <span className="mono">{selectedCard.identity.brand} · {selectedCard.identity.reference}</span>
              <h3>{selectedCard.identity.name}</h3>
              <div className="pom-watch-actions">
                <Link to={`/w/${selectedCard.id}`}>OPEN DOSSIER →</Link>
                <Link to={`/marketplaces?watch=${encodeURIComponent(selectedCard.id)}`}>MODEL SELLING COSTS →</Link>
                <button type="button" aria-pressed={saved.has(selectedCard.id)} onClick={() => saved.toggle(selectedCard.id)}>
                  {saved.has(selectedCard.id) ? '★ IN MY SAVED' : '☆ ADD TO MY SAVED'}
                </button>
              </div>
            </div>
            <dl>
              <div><dt>{estimate.stale ? 'Historical estimate' : 'Market estimate'}</dt><dd>{estimate.value != null ? money(estimate.value, 'USD') : '—'}</dd></div>
              <div><dt>Estimate band</dt><dd>{selectedCard.computed.estimate.band ? `${money(selectedCard.computed.estimate.band[0], 'USD')}–${money(selectedCard.computed.estimate.band[1], 'USD')}` : '—'}</dd></div>
              <div><dt>Comparable sales</dt><dd>{selectedCard.computed.estimate.n || '—'}</dd></div>
              <div><dt>Confidence</dt><dd>{selectedCard.computed.confidence.tier ?? '—'}</dd></div>
              <div><dt>1y real change</dt><dd>{selectedCard.computed.change_1y.real_pct != null ? `${selectedCard.computed.change_1y.real_pct > 0 ? '+' : ''}${selectedCard.computed.change_1y.real_pct}%` : '—'}</dd></div>
              <div><dt>Resellability</dt><dd>{selectedCard.computed.resellability.tier}</dd></div>
            </dl>
          </div>}

          {!unlisted && <div className="pom-investment-read" data-tone={read.tone}>
            <span className="mono">WHAT THE SALES EVIDENCE SUPPORTS</span>
            <strong>{read.label}</strong>
            <p>{read.body}</p>
          </div>}

          <div className="pom-lab-controls">
            <div className="pom-baseline-field pom-watch-basis-fields">
              <label>
                <span>Your starting value · USD</span>
                <input id="pom-watch-start" type="number" min="1" step="100" inputMode="numeric" value={manualWatchValue}
                  placeholder="Enter your value"
                  onChange={(event) => setManualWatchValue(event.target.value)} />
                <small>{hasManualValue ? 'USER INPUT · not a verified appraisal.' : unlisted ? 'Enter a starting value. An unlisted watch has no dossier estimate.' : estimate.value != null
                  ? `${estimate.stale ? 'HISTORICAL' : 'DOSSIER'} ESTIMATE · ${estimate.n} sales · tier ${selectedCard.computed.confidence.tier ?? '—'} · newest ${estimate.as_of ?? '—'}.`
                  : 'No estimate exists. Enter a current appraisal to run arithmetic without claiming a market valuation.'}</small>
              </label>
              {!unlisted && estimate.stale && estimate.value != null && !hasManualValue && <button type="button"
                className="btn secondary pom-history-toggle" aria-pressed={historicalAllowed}
                onClick={() => setHistoricalWatchId(historicalAllowed ? null : selectedCard.id)}>
                {historicalAllowed ? 'Stop using historical estimate' : `Use historical ${money(estimate.value, 'USD')} for illustration`}
              </button>}
              <label>
                <span>What you paid · USD (optional)</span>
                <input type="number" min="1" step="100" inputMode="numeric" value={purchaseCostBasis}
                  placeholder={watchBaseline?.toString() ?? 'Enter purchase price'}
                  onChange={(event) => setPurchaseCostBasis(event.target.value)} />
                <small>{enteredCostBasis != null
                  ? 'USER COST BASIS · used for net gain and break-even.'
                  : 'Blank uses the scenario starting value as a neutral cost basis.'}</small>
              </label>
              {watchBaseline != null && watchCostBasis != null && (
                <nav className="pom-basis-jumps" aria-label="Scenario results">
                  <a href="#pom-exit-costs">Exit costs ↓</a>
                  {exitFee && ownershipCost != null && <a href="#pom-decision">Decision sheet ↓</a>}
                </nav>
              )}
            </div>
            <RateControl id="pom-watch-rate" value={annualRate} onChange={setAnnualRate} context={unlisted ? overallIndex : watchIndex} />
          </div>

          {watchBaseline != null && watchBaseline > 0 && watchCostBasis != null && watchCostBasis > 0 ? (
            <>
              <div className="pom-basis-snapshot" aria-label="Scenario starting value and owner cost basis">
                <div>
                  <span className="mono">{usingHistorical ? 'HISTORICAL STARTING VALUE' : 'SCENARIO STARTING VALUE'}</span>
                  <strong>{money(watchBaseline, 'USD')}</strong>
                  <small>{hasManualValue
                    ? 'USER INPUT'
                    : `${selectedCard.computed.estimate.n} COMPS · TIER ${selectedCard.computed.confidence.tier ?? '—'} · AS OF ${selectedCard.computed.estimate.as_of ?? '—'}`}</small>
                </div>
                <div>
                  <span className="mono">YOUR COST BASIS</span>
                  <strong>{money(watchCostBasis, 'USD')}</strong>
                  <small>{enteredCostBasis != null ? 'USER INPUT' : 'HYPOTHETICAL · STARTING VALUE, NOT PURCHASE PRICE'}</small>
                </div>
                <div data-positive={watchBaseline >= watchCostBasis}>
                  <span className="mono">STARTING VALUE VS COST</span>
                  <strong>{signedMoney(watchBaseline - watchCostBasis, 'USD')}</strong>
                  <small>BEFORE SELLING FEES AND FUTURE OWNERSHIP COSTS</small>
                </div>
              </div>
              <ProjectionTable baseline={watchBaseline} annualRate={annualRate} currency="USD" />
              <p className="pom-formula mono">
                GROSS SCENARIO FROM {usingHistorical ? 'HISTORICAL ' : ''}{money(watchBaseline, 'USD')} · COST BASIS {money(watchCostBasis, 'USD')} IS USED ONLY FOR GAIN AND BREAK-EVEN · OWNERSHIP COSTS, TAX, CONDITION AND SELLING FEES EXCLUDED HERE
              </p>
            </>
          ) : (
            <p className="pom-projection-refusal">{watchBaseline != null ? 'Enter a valid purchase cost or leave it blank for a hypothetical baseline.' : !unlisted && estimate.stale
              ? 'Enter your own starting value or choose the historical estimate above. Neither is a current quote.'
              : 'Enter a starting value to run the scenario. This reference does not yet have enough comparable sales for a market estimate.'}</p>
          )}

          <div className="pom-net-lab" id="pom-exit-costs" tabIndex={-1}>
            <div className="pom-net-head">
              <div>
                <span className="mono">THE REALITY CHECK · NET, NOT GROSS</span>
                <h3>What could be left after owning and selling it?</h3>
              </div>
              <p>Choose a cited fee or enter your own. Set an annual reserve, including zero if you choose to model no carrying costs.</p>
            </div>

            <div className="pom-net-controls">
              <label>
                <span>Exit route · verified seller fee</span>
                <select aria-label="Exit route · verified seller fee" value={selectedExitScenario?.venue.id ?? (exitVenueId === 'owner' ? 'owner' : '')} onChange={(event) => setExitVenueId(event.target.value)}>
                  <option value="">Choose a fee basis</option>
                  <option value="owner">Enter my own seller fee</option>
                  {verifiedExitScenarios.map((scenario) => (
                    <option value={scenario.venue.id} key={scenario.venue.id}>
                      {scenario.venue.name} · {sellerFeeLabel(scenario.fee_rule!)}
                    </option>
                  ))}
                </select>
              </label>
              {exitVenueId === 'owner' && <label>
                <span>Assumed seller fee (%)</span>
                <input type="number" min="0" max="99" step="0.1" value={assumedFee} onChange={event => setAssumedFee(event.target.value)} />
                <small>Owner assumption; no flat fee included.</small>
              </label>}
              <label>
                <span>Annual ownership-cost reserve · USD</span>
                <input aria-label="Annual ownership-cost reserve · USD" type="number" min="0" step="100" inputMode="numeric" value={annualOwnershipCost}
                  placeholder="Enter amount" onChange={(event) => setAnnualOwnershipCost(event.target.value)} />
                <small>USER ASSUMPTION · service, insurance, shipping and storage vary. Enter the annual reserve you want the model to deduct.</small>
              </label>
            </div>

            {exitFee && ownershipCost != null && watchBaseline != null && watchCostBasis != null ? (
              <>
                <div className="pom-net-source">
                  {usingHistorical && <strong>Historical starting value · {money(watchBaseline, 'USD')} · newest sale {estimate.as_of ?? 'not recorded'}</strong>}
                  <strong className="mono">{selectedExitScenario?.venue.name.toUpperCase() ?? 'OWNER-ENTERED FEE'} · {sellerFeeLabel(exitFee)}</strong>
                  <span className="mono">{selectedExitScenario?.fee_rule
                    ? `SOURCE: OFFICIAL FEE PAGE · TIER VERIFIED · CHECKED ${selectedExitScenario.fee_rule.checked_date}`
                    : 'SOURCE: USER ASSUMPTION · NOT A QUOTE'} · COST BASIS: {enteredCostBasis != null ? 'USER INPUT' : 'HYPOTHETICAL'} {money(watchCostBasis, 'USD')} · OWNERSHIP COST: USER ASSUMPTION {money(ownershipCost, 'USD')}/YR</span>
                  <span className="mono">ONLY THE SELLER FEE ENTERS THIS NET-OUTCOME MODEL · ANY BUYER FEE SHOWN ON THE VENUE PAGE IS NOT DEDUCTED HERE</span>
                  <span>{selectedExitScenario?.fee_rule?.sources.map((source, index) => <span key={source.url}>
                    {index > 0 ? ' · ' : ''}<a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a>
                  </span>)}</span>
                </div>
                <DecisionSheet baseline={watchBaseline} costBasis={watchCostBasis} annualRate={annualRate}
                  basisLabel={hasManualValue ? 'user input' : `${usingHistorical ? 'historical estimate' : 'dossier estimate'} · newest sale ${estimate.as_of ?? 'not recorded'}`}
                  annualOwnershipCost={ownershipCost} fee={exitFee} />
                <NetProjectionTable baseline={watchBaseline} costBasis={watchCostBasis} annualRate={annualRate}
                  annualOwnershipCost={ownershipCost} fee={exitFee} />
                <p className="pom-formula mono">
                  NET SALE OUTCOME = GROSS SCENARIO − MODELED SELLER FEE − ({money(ownershipCost, 'USD')} × YEARS HELD) · NET VS COST BASIS = NET SALE OUTCOME − {money(watchCostBasis, 'USD')} · TAX, INFLATION, PURCHASE FEES, CONDITION AND NEGOTIATED PRICE STILL EXCLUDED
                </p>
              </>
            ) : (
              <p className="pom-projection-refusal">No net result until the starting value, seller fee and annual reserve are specified. Empty costs are not zero.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function AxisChip({ axis, value }: { axis: string; value: PomAxisTier }) {
  return (
    <span className={`score-axis score-axis--${axis.toLowerCase()}`}>
      <span className="score-axis-label">{axis.toUpperCase()}</span>
      <span className={axisClass(value)}>{value}</span>
    </span>
  )
}

function DistributionChart() {
  // Count watches per (axis, tier).
  const axes: Array<{ key: 'rarity' | 'demand' | 'provenance' | 'resellability'; label: string; hue: string }> = [
    { key: 'rarity', label: 'RARITY', hue: 'var(--coral)' },
    { key: 'demand', label: 'DEMAND', hue: 'var(--yellow)' },
    { key: 'provenance', label: 'STORY', hue: 'var(--navy)' },
    { key: 'resellability', label: 'RESELLABILITY', hue: 'var(--teal)' },
  ]
  const tiers: PomAxisTier[] = ['STRONG', 'NEUTRAL', 'WEAK', 'UNKNOWN']

  return (
    <div className="pom-chart" role="img" aria-label="Distribution of the 14 watches across the four axes">
      <p className="pom-chart-title">
        <span>COLLECTION DISTRIBUTION</span>
        <span className="mono">14 WATCHES × 4 AXES = 56 DATA POINTS</span>
      </p>
      <div className="pom-chart-bars">
        {axes.map((axis) => {
          const counts: Record<PomAxisTier, number> = { STRONG: 0, NEUTRAL: 0, WEAK: 0, UNKNOWN: 0 }
          for (const w of POM_COLLECTION) {
            counts[w[axis.key]]++
          }
          return (
            <div className="pom-chart-bar" key={axis.key}>
              <p className="pom-chart-axis mono" style={{ color: axis.hue }}>{axis.label}</p>
              <div className="pom-chart-track">
                {tiers.map((t) => {
                  const n = counts[t]
                  if (n === 0) return null
                  const pct = (n / 14) * 100
                  const cls = t === 'STRONG' ? 'pom-bar-strong' : t === 'NEUTRAL' ? 'pom-bar-neutral' : t === 'WEAK' ? 'pom-bar-weak' : 'pom-bar-unknown'
                  return (
                    <div key={t} className={`pom-bar ${cls}`} style={{ width: `${pct}%` }} title={`${t}: ${n} watches`}>
                      <span className="pom-bar-n">{n}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
      <div className="pom-chart-legend mono">
        <span><span className="pom-legend-swatch pom-bar-strong" /> STRONG</span>
        <span><span className="pom-legend-swatch pom-bar-neutral" /> NEUTRAL</span>
        <span><span className="pom-legend-swatch pom-bar-weak" /> WEAK</span>
      </div>
    </div>
  )
}

function WatchCard({ watch }: { watch: PomWatch }) {
  const photo = watch.image.startsWith('/img/pom-real/')
  const identification = POM_IDENTIFICATIONS.find(row => row.position === watch.position)
  return (
    <article className="pom-card" id={`pom-${watch.position}`}>
      <div className="pom-card-lead">
        <div className="pom-card-image">
          <img src={watch.image} alt={`${photo ? 'Reference photograph' : 'Editorial illustration'} for ${watch.brand} ${watch.reference}`} loading="lazy" decoding="async" width={400} height={300} />
          <span className="pom-card-pos">{String(watch.position).padStart(2, '0')}</span>
        </div>
        <div className="pom-card-identity">
          <p className="pom-card-meta mono">
            <span className="pom-card-brand">{watch.brand.toUpperCase()}</span>
            <span className="pom-card-ref">{watch.reference}</span>
          </p>
          <h3 className="pom-card-name">{watch.watch}</h3>
          <p className="pom-card-price mono">{formatPrice(watch)} · at publication</p>
        </div>
      </div>
      <div className="pom-card-body">
        {identification && <p className="pom-card-note">
          <a href={POM_BIO.reviewed_url}>Reported #{watch.position}: {identification.sourceLabel}</a>. {identification.gap}
        </p>}
        <p className="pom-card-note">{watch.note}</p>
        {watch.tip && (
          <p className="pom-card-tip">
            <span className="pom-tip-kicker">COLLECTING TIP</span>
            {watch.tip}
          </p>
        )}
        <div className="pom-score-track">
          <div className="pom-card-axes">
            <AxisChip axis="rarity" value={watch.rarity} />
            <AxisChip axis="demand" value={watch.demand} />
            <AxisChip axis="provenance" value={watch.provenance} />
            <AxisChip axis="resellability" value={watch.resellability} />
          </div>
        </div>
        <div className="pom-card-actions">
          {watch.dossierId
            ? <Link to={`/w/${watch.dossierId}`}>RELATED DOSSIER →</Link>
            : <Link to={`/register?brand=${encodeURIComponent(watch.brand)}`}>SEE IN REGISTER →</Link>}
        </div>
      </div>
    </article>
  )
}

export default function Pom() {
  const strongCount = useMemo(
    () => POM_COLLECTION.filter((w) => w.rarity === 'STRONG' || w.demand === 'STRONG').length,
    [],
  )
  return (
    <div className="pom-page">
      <HeroBanner
        hue="navy"
        size="lg"
        eyebrow={`UNCLE POM'S COLLECTION · ${POM_AGGREGATE.count} WATCHES FROM A ${POM_BIO.article_date.slice(0, 4)} VOICE TV CSI-LA COMPILATION`}
        title={<>Uncle Pom's Collection.</>}
        subtitle={
          <>
            {POM_AGGREGATE.count} watches reported in a 2018 Voice TV list. The ledger records what
            was reported, where the identification is uncertain, and what we cannot price today.
          </>
        }
        primary={{ to: '#value-lab', label: 'TRY THE VALUE LAB' }}
        secondary={{ to: '#ledger', label: `SEE THE ${POM_AGGREGATE.count} WATCHES` }}
      />

      <p className="crumb"><Link to="/">← HOME</Link></p>

      <section className="pom-bio" aria-labelledby="pom-collection-source">
        <h2 id="pom-collection-source" className="sect-h">The collection at a glance</h2>
        <dl className="pom-bio-facts">
          <div><dt>Reported source</dt><dd><a href={POM_BIO.reviewed_url}>Voice TV / CSI LA follow-up</a>{' · '}<time dateTime={POM_BIO.article_date}>{POM_BIO.article_date}</time> snapshot</dd></div>
          <div><dt>Watches</dt><dd>{POM_AGGREGATE.count}</dd></div>
          <div><dt>Brands</dt><dd>{POM_AGGREGATE.brands}</dd></div>
          <div><dt>Editorial: strong rarity or demand</dt><dd>{strongCount} of {POM_AGGREGATE.count}</dd></div>
          <div><dt>Related dossiers</dt><dd>{POM_AGGREGATE.has_dossier}</dd></div>
        </dl>
        <details className="pom-bio-text">
          <summary>About Uncle Pom and the collection</summary>
          <p>
            {POM_BIO.full_name} is a Thai public figure: a former army officer, former
            Deputy Prime Minister of Thailand, and former Minister of Defence. The
            collection below is the {POM_AGGREGATE.count} watches attributed to him by the
            CSI LA Facebook page and reported by Voice TV on {POM_BIO.article_date}.
            This is a record of reporting, not an authentication or ownership finding.
          </p>
          <p>
            The happiness that you can get is the one that is in your heart. Choosing
            the right watch that represents your character is more important than
            wearing an expensive watch that people think is not you. We extend that
            to the dossier as well: a watch is a feeling, not a trophy. Whatever
            these {POM_AGGREGATE.count} watches mean to their owner, the four axes below
            preserve the original editorial reading. They do not determine a price.
          </p>
        </details>
      </section>

      <ValueLab />

      <DistributionChart />

      <section className="pom-ledger" id="ledger">
        <div className="pom-ledger-head">
          <h2>The 14 watches.</h2>
          <span className="sticker-inline mono">EDITORIAL RATINGS · RARITY · DEMAND · STORY · RESELLABILITY</span>
        </div>
        <div className="pom-grid">
          {POM_COLLECTION.map((w) => <WatchCard key={`${w.position}-${w.brand}-${w.reference}`} watch={w} />)}
        </div>
        <p className="pom-meth-foot mono">
          RATINGS ARE EDITORIAL, NOT COMPUTED DOSSIER SCORES. SEE <Link to="/methodology">/METHODOLOGY</Link> FOR THE DIFFERENCE.
          BAHT VALUES ARE REPORTED FIGURES, NOT VERIFIED PURCHASE PRICES OR CURRENT VALUES.
          ANY WRIST THIS WATCH IS ON CAN BE WORN; WE SCORE THE REFERENCE, NOT THE WRIST.
        </p>
      </section>
    </div>
  )
}
