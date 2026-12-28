import { useEffect, useState } from 'react'
import { Outlet, NavLink, useLocation } from 'react-router-dom'
import { loadDataset, type Dataset } from './lib/data.ts'
import { DataContext } from './lib/dataset-context.ts'
import { CompareProvider } from './lib/compare-context.tsx'
import { SavedProvider } from './lib/saved-context.tsx'
import { useRecentlyViewed } from './lib/recently-viewed.ts'
import CompareDock from './components/CompareDock.tsx'
import CityLayer from './components/CityLayer.tsx'
import { CityToggle, useCity } from './components/CityToggle.tsx'
import ErrorBoundary from './components/ErrorBoundary.tsx'
import SavedBadge from './components/SavedBadge.tsx'
import ThemeToggle from './components/ThemeToggle.tsx'
import TimePopMark from './components/TimePopMark.tsx'
import { SearchPalette } from './lib/SearchPalette.tsx'

// Top-bar nav. Kept short on purpose — the footer carries the rest. Seven
// items is the most that fits the masthead without scrolling on a 1280px
// viewport. The order follows the report: what it is, what it is worth, its
// stories, who wears it. Watchmaking, About, Data and Uncle Pom live in the footer.
const NAV = [
  { to: '/', label: 'Your watch' },
  { to: '/register', label: 'Objects' },
  { to: '/brands', label: 'Brands' },
  { to: '/marketplaces', label: 'Marketplaces' },
  { to: '/economy', label: 'Economy' },
  { to: '/bible', label: 'Bible' },
  { to: '/learn', label: 'Learn' },
  { to: '/screen', label: 'On Screen' },
]

const PAGE_TITLES: Record<string, string> = {
  '/': 'Show me your watch — Time Pop',
  '/register': 'Object Archive — Time Pop',
  '/brands': 'Brand Directory — Time Pop',
  '/marketplaces': 'Global Marketplaces & Venues — Time Pop',
  '/venues': 'Global Marketplaces & Venues — Time Pop',
  '/auction': 'Auction Census — Time Pop',
  '/auction-census': 'Auction Census — Time Pop',
  '/photos': 'Rolex Object Atlas — Time Pop',
  '/screen': 'Watches on Screen — Time Pop',
  '/economy': 'Attention, Supply & Price — Time Pop',
  '/labs': 'Labs — Speculative Instruments — Time Pop',
  '/data': 'Data Pipeline — Time Pop',
  '/glossary': 'Glossary — Time Pop',
  '/watchmaking': 'Watchmaking — Time Pop',
  '/bible': 'The Bible — Time Pop',
  '/learn': 'Twelve questions about time — Time Pop',
  '/about': 'About — Time Pop',
  '/discover': 'Discover a Watch — Time Pop',
  '/rehome': 'Rehome a Watch — Time Pop',
  '/compare': 'Compare References — Time Pop',
  '/signals': 'Scarcity Economics — Time Pop',
  '/patterns': 'Pattern Screen — Time Pop',
  '/starter': 'Starter Paths — Time Pop',
  '/methodology': 'Methodology — Time Pop',
  '/resources': 'Resources — The Reference Shelf — Time Pop',
  '/legal': 'Fine Print — Time Pop',
  '/paper': 'Working Paper — Time Pop',
}

export default function App() {
  const [data, setData] = useState<Dataset | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [city, setCity, cities] = useCity()
  const { pathname } = useLocation()
  const retryDataset = () => {
    setErr(null)
    loadDataset().then(setData, (e) => setErr(String(e)))
  }

  useEffect(() => { loadDataset().then(setData, (e) => setErr(String(e))) }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => {
    if (!pathname.startsWith('/w/')) document.title = PAGE_TITLES[pathname] ?? PAGE_TITLES['/']
  }, [pathname])

  return (
    <DataContext.Provider value={data}>
      <CompareProvider>
      <SavedProvider>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <SearchPalette />
      <RecentlyViewedTracker />
      <CityLayer city={city.slug} route={pathname} />
      <header className="hdr">
        <div className="shell hdr-in">
          <NavLink to="/" end className="wordmark" aria-label="Time Pop — home">
            <TimePopMark />
            <span className="wm-stack">
              <span className="wm-main">Time Pop</span>
              <span className="wm-sub mono">A LIVING ARCHIVE OF WATCHES</span>
              <span className="wm-tag">EST. 2005</span>
            </span>
          </NavLink>
          <div className="hdr-cluster">
            <button type="button" className="srch-btn mono" onClick={() => {
              window.dispatchEvent(new CustomEvent('timepop:open-search'))
            }} aria-label="Open search">
              <span>⌕</span><span className="srch-btn-text">SEARCH</span><span className="srch-btn-kbd">⌘K</span>
            </button>
            <SavedBadge />
            <ThemeToggle />
            <CityToggle current={city} cities={cities} onPick={setCity} />
          </div>
          <nav className="nav" aria-label="Main navigation">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.to === '/'}
                className={({ isActive }) => 'nav-a mono' + (isActive ? ' on' : '')}>
                {n.label.toUpperCase()}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="shell" id="main-content">
        {err ? (
          <div className="boot mono" role="alert">
            <p>The watch data could not load. Please retry.</p>
            <button type="button" onClick={retryDataset}>Retry loading data</button>
          </div>
        ) : !data ? (
          <p className="boot mono" role="status" aria-live="polite">LOADING TIME POP…</p>
        ) : (
          <ErrorBoundary key={pathname}>
            <Outlet />
          </ErrorBoundary>
        )}
      </main>
      <footer className="ftr">
        <div className="shell">
          <p className="ftr-meta mono micro">
            {data ? `${data.count} REFERENCES · DATA BUILT ${data.built} · METHODOLOGY V${data.methodology_version}` : ''}
            {' · CITY '}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer noopener"
              className="ftr-credit"
            >
              © OpenStreetMap CONTRIBUTORS
            </a>
            {' · UNKNOWN HEIGHTS FLAT · LIGHTS AND ROAD WIDTHS ILLUSTRATIVE · CAMERA VIEWPOINT IS NOT VERIFIED ACCESS'}
          </p>
          <p className="micro dim">
            Every number on this site traces to a cited public source or is computed from cited evidence — the
            methodology page shows how, including what we refuse to estimate. No affiliation with any watch brand.
            Prices are evidence, not financial advice. A Dr Non system.
          </p>
          <p className="micro mono ftr-links">
            <NavLink to="/" end>YOUR WATCH</NavLink>
            <NavLink to="/about">ABOUT</NavLink>
            <NavLink to="/learn">TWELVE QUESTIONS</NavLink>
            <NavLink to="/brands">BRANDS</NavLink>
            <NavLink to="/watchmaking">WATCHMAKING</NavLink>
            <NavLink to="/bible">BIBLE</NavLink>
            <NavLink to="/pom">UNCLE POM'S</NavLink>
            <NavLink to="/saved">MY SAVED</NavLink>
            <NavLink to="/glossary">GLOSSARY</NavLink>
            <NavLink to="/data">DATA</NavLink>
            <NavLink to="/auction">AUCTION CENSUS</NavLink>
            <NavLink to="/discover">DISCOVER</NavLink>
            <NavLink to="/compare">COMPARE</NavLink>
            <NavLink to="/signals">SCARCITY</NavLink>
            <NavLink to="/starter">STARTER PATHS</NavLink>
            <NavLink to="/labs">LABS</NavLink>
            <NavLink to="/methodology">METHODOLOGY</NavLink>
            <NavLink to="/paper">WORKING PAPER</NavLink>
            <NavLink to="/resources">RESOURCES</NavLink>
            <NavLink to="/legal">FINE PRINT</NavLink>
          </p>
        </div>
      </footer>
      <CompareDock />
      </SavedProvider>
      </CompareProvider>
    </DataContext.Provider>
  )
}

/** Watches the route, updates the recently-viewed list. Renders nothing. */
function RecentlyViewedTracker() {
  useRecentlyViewed()
  return null
}
